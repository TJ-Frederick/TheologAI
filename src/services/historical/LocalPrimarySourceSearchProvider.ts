import type { DocumentInfo, IHistoricalDocumentRepository, RepositoryResult } from '../../kernel/repositories.js';
import { buildLocalDocumentResourceUri } from '../../kernel/documentResource.js';
import {
  LOCAL_PRIMARY_SOURCE_ATTRIBUTION,
  localEditionReadiness,
  type PrimarySourceProviderResult,
  type PrimarySourceResultWindow,
  type PrimarySourceSearchQuery,
} from './primarySourceTypes.js';
import { formatLocalDocumentSectionResourceWithIdentity } from '../../formatters/historicalFormatter.js';
import type { LocalPrimarySourceSearchPort, PrimarySourceSearchProviderPort } from './PrimarySourceSearchPorts.js';

// Discovery terms attested in the editions. A match can occur in an objection
// or condemnation; only the exact passage establishes the source's position.
const conceptVocabulary: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:limited atonement|definite atonement|particular redemption)\b/i, 'saving efficacy death'],
  [/\b(?:theosis|deification|divinization)\b/i, 'made man made God'],
  [/\b(?:divine simplicity|simplicity of God)\b/i, 'without body parts passions'],
  [/\b(?:penal substitution(?:ary atonement)?|vicarious punishment)\b/i, 'bore wrath'],
  [/\b(?:sola fide|justification by faith alone)\b/i, 'justified faith'],
];

export class LocalPrimarySourceSearchProvider implements LocalPrimarySourceSearchPort {
  constructor(private readonly repository: IHistoricalDocumentRepository) {}

  search(input: PrimarySourceSearchQuery): Promise<PrimarySourceProviderResult> {
    return this.searchWithCatalog(input, () => this.repository.listDocuments());
  }

  forPlan(): PrimarySourceSearchProviderPort {
    let catalog: Promise<DocumentInfo[]> | undefined;
    const readCatalog = async () => this.repository.listDocuments();
    const listDocuments = () => {
      if (catalog) {
        // On failure, each follower still gets its own original catalog attempt.
        return catalog.catch(readCatalog);
      }
      catalog = readCatalog();
      return catalog;
    };
    return { search: input => this.searchWithCatalog(input, listDocuments) };
  }

  private async searchWithCatalog(
    input: PrimarySourceSearchQuery,
    listDocuments: () => RepositoryResult<DocumentInfo[]>,
  ): Promise<PrimarySourceProviderResult> {
    const page = input.page ?? 1;
    const limit = input.limit ?? 5;
    const selection = input.selection ?? 'relevance';
    if (page !== 1) {
      return result('unsupported_filter', page, false, [], ['The local historical index does not support pagination; page was not silently ignored.']);
    }
    const documents = await listDocuments();
    const selected = selectCatalogScope(documents, input);
    if (selected.scope.eligibleDocumentCount === 0) {
      return result('catalog_miss', page, false, [], selected.notices, selected.scope);
    }

    const search = (text: string) => this.repository.searchPrimarySources({
      text,
      match: input.match ?? 'all_terms',
      selection,
      ...(selected.restricted ? { documentIds: selected.documents.map(document => document.id) } : {}),
      limit: limit + 1,
    });
    let searchText = input.text;
    let rows = await search(searchText);
    if (!rows.length && input.match !== 'phrase') {
      const normalized = input.text.normalize('NFC').trim().replace(/\s+/gu, ' ');
      const expansion = conceptVocabulary.find(([label]) => label.test(normalized));
      if (expansion) {
        const [label, terms] = expansion;
        searchText = normalized.replace(label, terms);
        rows = await search(searchText);
        selected.notices.push(rows.length
          ? 'Vocabulary expansion: the original query had zero hits. Returned hits matched all of “' + terms + '” and any remaining query terms.'
          : 'Vocabulary expansion: the original query and the retry using “' + terms + '” had zero hits.');
      }
    }
    const additionalMatchObserved = rows.length > limit;
    const hits = rows.slice(0, limit).map((row, index) => ({
      provider: 'local' as const,
      title: row.document.title,
      ...(row.section.title ? { sectionLabel: row.section.title } : {}),
      snippet: boundedMatchContext(row.section.content, searchText, input.match ?? 'all_terms', 500),
      locator: {
        kind: 'local_section' as const,
        documentId: row.document.id,
        sectionKey: row.sectionKey,
        sourceOrdinal: row.sourceOrdinal,
        url: buildLocalDocumentResourceUri(row.document.id, row.sectionKey)!,
      },
      rankWithinProvider: index + 1,
      page,
      snippetOnly: true as const,
      attribution: LOCAL_PRIMARY_SOURCE_ATTRIBUTION,
      documentType: row.document.type,
      ...(row.document.date ? { documentDate: row.document.date } : {}),
      ...(row.document.catalog?.creators.length ? { creators: row.document.catalog.creators } : {}),
      ...(row.document.catalog ? { metadataStatus: row.document.catalog.metadataStatus } : {}),
      ...(row.document.catalog ? { metadataProvenanceIds: row.document.catalog.metadataProvenanceIds } : {}),
      editionReadiness: localEditionReadiness(row.document.editionProvenance),
      resourceSizeBytes: new TextEncoder().encode(
        formatLocalDocumentSectionResourceWithIdentity(row.document, row.section, {
          sectionKey: row.sectionKey,
          sourceOrdinal: row.sourceOrdinal,
          resolution: 'canonical',
          canonicalUri: buildLocalDocumentResourceUri(row.document.id, row.sectionKey)!,
        }),
      ).byteLength,
    }));
    return result(
      hits.length > 0 ? 'ok' : 'no_results', page, true, hits, selected.notices, selected.scope,
      additionalMatchObserved ? 'additional_match_observed' : 'no_additional_match_observed',
    );
  }
}

function result(
  status: PrimarySourceProviderResult['status'],
  page: number,
  searched: boolean,
  hits: PrimarySourceProviderResult['hits'] = [],
  notices: string[] = [],
  scope?: PrimarySourceProviderResult['scope'],
  additionalMatchStatus: PrimarySourceResultWindow['additionalMatchStatus'] = 'not_evaluated',
): PrimarySourceProviderResult {
  return {
    provider: 'local', status, searched, page, hitCount: hits.length, hits, notices,
    resultWindow: { returnedHitCount: hits.length, additionalMatchStatus },
    ...(scope ? { scope } : {}),
  };
}

function normalizeForExactComparison(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');
}

const MAX_SCOPE_DOCUMENTS = 8;

function selectCatalogScope(documents: DocumentInfo[], input: PrimarySourceSearchQuery): {
  documents: DocumentInfo[];
  restricted: boolean;
  scope: NonNullable<PrimarySourceProviderResult['scope']>;
  notices: string[];
} {
  const requested = {
    ...(input.work ? { work: input.work } : {}),
    ...(input.author ? { author: input.author } : {}),
    ...(input.startYear !== undefined ? { startYear: input.startYear } : {}),
    ...(input.endYear !== undefined ? { endYear: input.endYear } : {}),
  };
  const restricted = Object.keys(requested).length > 0;
  let candidates = documents;
  const notices: string[] = [];
  let incomplete = false;

  if (input.work !== undefined) {
    const work = normalizeForExactComparison(input.work);
    candidates = candidates.filter(document => [document.id, document.title, ...(document.catalog?.lookupAliases ?? [])]
      .some(alias => normalizeForExactComparison(alias) === work));
  }
  if (input.author !== undefined) {
    const author = normalizeForExactComparison(input.author);
    incomplete = candidates.some(document => !document.catalog || document.catalog.creators.length === 0);
    candidates = candidates.filter(document => document.catalog?.creators
      .some(creator => normalizeForExactComparison(creator.name) === author));
  }
  if (input.startYear !== undefined || input.endYear !== undefined) {
    incomplete = incomplete || candidates.some(document => document.catalog?.composition.startYear === undefined
      || document.catalog.composition.endYear === undefined);
    const requestedStart = input.startYear ?? Number.MIN_SAFE_INTEGER;
    const requestedEnd = input.endYear ?? Number.MAX_SAFE_INTEGER;
    candidates = candidates.filter(document => {
      const composition = document.catalog?.composition;
      return composition?.startYear !== undefined && composition.endYear !== undefined
        && composition.startYear <= requestedEnd && composition.endYear >= requestedStart;
    });
  }

  if (restricted && candidates.length === 0) {
    notices.push('No hosted catalog work matched every requested work, creator, and inclusive overlapping composition-date restriction; the text search was not broadened.');
  }
  if (incomplete) {
    notices.push('One or more hosted works lacked reviewed metadata needed to evaluate the requested scope and were not treated as matches.');
  }
  const eligibleDocuments = candidates.slice(0, MAX_SCOPE_DOCUMENTS).map(document => ({
    id: document.id,
    title: document.title,
    metadataStatus: document.catalog?.metadataStatus ?? ('unknown' as const),
    editionReadiness: localEditionReadiness(document.editionProvenance),
  }));
  return {
    documents: candidates,
    restricted,
    notices,
    scope: {
      status: incomplete ? 'metadata_incomplete' : candidates.length === 0 ? 'catalog_miss' : 'matched',
      requested,
      eligibleDocumentCount: candidates.length,
      eligibleDocuments,
      eligibleDocumentsTruncated: candidates.length > eligibleDocuments.length,
    },
  };
}

export function boundedMatchContext(value: string, query: string, matchMode: 'all_terms' | 'phrase', maximum: number): string {
  const normalized = value.normalize('NFC')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
  const characters = Array.from(normalized);
  if (characters.length <= maximum) return normalized;

  const normalizedQuery = query.normalize('NFC').replace(/\s+/gu, ' ').trim();
  const terms = matchMode === 'phrase' ? [normalizedQuery] : normalizedQuery.split(' ').filter(Boolean);
  let match = terms.length > 1 ? closestTermCluster(characters, terms, maximum - 2) : undefined;
  for (const term of match ? [] : terms) {
    const found = findCaseInsensitive(characters, Array.from(term));
    if (found && (!match || found.start < match.start)) match = found;
  }
  if (!match) {
    // FTS5 can match English inflections absent from the literal query.
    const stem = (word: string) => word.toLowerCase().replace(/(?:ations?|ing|ed|es|s)$/, '');
    const stems = new Set(normalizedQuery.split(' ').map(stem).filter(word => /^[a-z]{4,}$/.test(word)));
    for (const word of normalized.matchAll(/[\p{L}\p{N}\p{M}_]+/gu)) {
      if (stems.has(stem(word[0]))) {
        match = { start: Array.from(normalized.slice(0, word.index)).length, length: Array.from(word[0]).length };
        break;
      }
    }
  }
  if (!match) return characters.slice(0, maximum - 1).join('') + '…';

  const interiorBudget = maximum - 2;
  const before = Math.max(0, Math.floor((interiorBudget - Math.min(match.length, interiorBudget)) / 2));
  let start = Math.max(0, match.start - before);
  let end = Math.min(characters.length, start + interiorBudget);
  if (end - start < interiorBudget) start = Math.max(0, end - interiorBudget);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < characters.length ? '…' : '';
  const available = maximum - Array.from(prefix + suffix).length;
  end = Math.min(characters.length, start + available);
  return `${prefix}${characters.slice(start, end).join('')}${end < characters.length ? '…' : ''}`;
}

/** Prefer the most distinct whole query terms, then the shortest enclosing span. */
function closestTermCluster(characters: string[], terms: string[], budget: number) {
  const wanted = new Set(terms.map(term => term.toLowerCase()));
  const latest = new Map<string, number>();
  let best: { start: number; length: number } | undefined;
  let bestCount = 1;
  const wordCharacter = /[\p{L}\p{N}\p{M}_]/u;
  for (let end = 0; end < characters.length;) {
    const start = end;
    while (end < characters.length && wordCharacter.test(characters[end]!)) end++;
    if (end === start) { end++; continue; }
    const term = characters.slice(start, end).join('').toLowerCase();
    if (!wanted.has(term)) continue;
    latest.delete(term);
    latest.set(term, start);
    // Map iteration follows last occurrence order. Expired hits cannot
    // participate in any later window.
    for (const [key, position] of latest) {
      if (end - position <= budget) break;
      latest.delete(key);
    }
    const first = latest.values().next().value;
    if (first === undefined || latest.size < 2) continue;
    const length = end - first;
    if (latest.size > bestCount || (latest.size === bestCount && best && length < best.length)) {
      best = { start: first, length };
      bestCount = latest.size;
    }
  }
  return best;
}

function findCaseInsensitive(haystack: string[], needle: string[]): { start: number; length: number } | undefined {
  if (needle.length === 0) return undefined;
  const foldedNeedle = needle.map(character => character.toLowerCase());
  for (let start = 0; start <= haystack.length - needle.length; start++) {
    let matches = true;
    for (let offset = 0; offset < needle.length; offset++) {
      if (haystack[start + offset].toLowerCase() !== foldedNeedle[offset]) {
        matches = false;
        break;
      }
    }
    if (matches) return { start, length: needle.length };
  }
  return undefined;
}
