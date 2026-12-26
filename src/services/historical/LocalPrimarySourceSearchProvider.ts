import { buildHistoricalHierarchyResourceUri } from '../../kernel/historicalHierarchyResource.js';
import type { HistoricalHierarchyService } from './HistoricalHierarchyService.js';
import type { DocumentInfo, IHistoricalDocumentRepository, RepositoryResult } from '../../kernel/repositories.js';
import { buildLocalDocumentResourceUri } from '../../kernel/documentResource.js';
import {
  LOCAL_PRIMARY_SOURCE_ATTRIBUTION,
  localEditionReadiness,
  type LocalPrimarySourceSearchHit,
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

const stopwords = new Set(
  'a an and are as at be by did do does for from has have how in is it of on or that the this to was were what when where which who why with'.split(' '),
);

function relaxation(text: string): string[] | undefined {
  if (/[\p{N}'’]/u.test(text)) return;
  const words = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
  // Keep numbers, contractions and negation intact. Avoid single-word retries
  // and bound punctuation-split input independently of the MCP word limit.
  if (words.some(word => ['no', 'not', 'never', 'nor', 'without'].includes(word))) return;
  const terms = [...new Set(words.filter(word => word.length > 1 && !stopwords.has(word)))];
  if (terms.length < 2 || terms.length > 12 || (terms.length === 2 && terms.length === words.length)) return;
  return terms;
}

export class LocalPrimarySourceSearchProvider implements LocalPrimarySourceSearchPort {
  constructor(
    private readonly repository: IHistoricalDocumentRepository,
    private readonly hierarchy?: HistoricalHierarchyService,
    private readonly mode: 'literal' | 'legacy' | 'general' | 'combined' = 'combined',
  ) {}

  private async catalog(): Promise<DocumentInfo[]> {
    return [...await this.repository.listDocuments(), ...await this.hierarchy?.listCatalogDocuments() ?? []];
  }

  search(input: PrimarySourceSearchQuery): Promise<PrimarySourceProviderResult> {
    return this.searchWithCatalog(input, () => this.catalog());
  }

  forPlan(): PrimarySourceSearchProviderPort {
    let catalog: Promise<DocumentInfo[]> | undefined;
    const readCatalog = async () => this.catalog();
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

    const flat = selected.documents.filter(doc => !('hierarchyCoverage' in doc));
    const trees = selected.documents.filter(doc => 'hierarchyCoverage' in doc);
    if (trees.length) selected.notices.push('Hierarchy coverage is limited to published direct bodies. Check the catalog for exclusions. Read node hits with historical_hierarchy_lookup.');
    const search = async (text: string, relaxed = false) => {
      const options = { text, ...(relaxed ? { relaxed } : {}), match: input.match ?? 'all_terms', selection, limit: limit + 1 } as const;
      const sections = flat.length ? await this.repository.searchPrimarySources({
        ...options, ...(selected.restricted ? { documentIds: flat.map(doc => doc.id) } : {}),
      }) : [];
      const nodes = trees.length ? await this.hierarchy!.searchPrimarySourceNodes({
        ...options, documentIds: trees.map(doc => doc.id),
      }) : [];
      // Stable alternating leads, preserving each index order. For diversity
      // finish each per-work round before starting the next in either index.
      const leads = nodes.map(node => ({ ...node, document: trees.find(doc => doc.id === node.id)! }));
      const merged: (typeof sections[number] | typeof leads[number])[] = [];
      for (let i = 0; i < Math.max(sections.length, leads.length); i++) {
        if (sections[i]) merged.push(sections[i]!);
        if (leads[i]) merged.push(leads[i]!);
      }
      if (selection !== 'work_diversity') return merged;
      const counts = new Map<string, number>();
      return merged.map(row => {
        const round = counts.get(row.document.id) ?? 0;
        counts.set(row.document.id, round + 1);
        return { row, round };
      }).sort((a,b) => a.round - b.round).map(({ row }) => row);
    };
    let searchText = input.text;
    let rows = await search(searchText);
    if (this.mode !== 'literal' && !rows.length && input.match !== 'phrase') {
      const normalized = input.text.normalize('NFC').trim().replace(/\s+/gu, ' ');
      const expansion = (this.mode === 'legacy' || this.mode === 'combined') && conceptVocabulary.find(([label]) => label.test(normalized));
      if (expansion) {
        const [label, terms] = expansion;
        searchText = normalized.replace(label, terms);
        rows = await search(searchText);
        selected.notices.push(rows.length
          ? 'Vocabulary expansion: the original query had zero hits. Returned hits matched all of “' + terms + '” and any remaining query terms.'
          : 'Vocabulary expansion: the original query and the retry using “' + terms + '” had zero hits.');
      }
      if (!rows.length && (this.mode === 'general' || this.mode === 'combined')) {
        const terms = relaxation(normalized);
        if (terms) {
          searchText = terms.join(' ');
          rows = await search(searchText, true);
          selected.notices.unshift(`Relaxed search after zero strict hits. Required at least ${Math.max(2, terms.length - 1)} of ${terms.length} distinct terms after removing common words. Verify each lead in context.`);
        }
      }
    }
    const additionalMatchObserved = rows.length > limit;
    const hits = rows.slice(0, limit).map((row, index): LocalPrimarySourceSearchHit => ({
      provider: 'local' as const,
      title: row.document.title,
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
      ...('nodeKey' in row ? {
        sectionLabel: row.label,
        snippet: row.snippet,
        locator: {
          kind: 'local_node' as const, documentId: row.document.id, nodeKey: row.nodeKey,
          url: buildHistoricalHierarchyResourceUri(row.document.id, row.nodeKey)!,
        },
      } : {
        ...(row.section.title ? { sectionLabel: row.section.title } : {}),
        snippet: boundedMatchContext(row.section.content, searchText, input.match ?? 'all_terms', 500),
        locator: {
          kind: 'local_section' as const,
          documentId: row.document.id,
          sectionKey: row.sectionKey,
          sourceOrdinal: row.sourceOrdinal,
          url: buildLocalDocumentResourceUri(row.document.id, row.sectionKey)!,
        },
        resourceSizeBytes: new TextEncoder().encode(
          formatLocalDocumentSectionResourceWithIdentity(row.document, row.section, {
            sectionKey: row.sectionKey,
            sourceOrdinal: row.sourceOrdinal,
            resolution: 'canonical',
            canonicalUri: buildLocalDocumentResourceUri(row.document.id, row.sectionKey)!,
          }),
        ).byteLength,
      }),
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

export function selectCatalogScope(documents: DocumentInfo[], input: Pick<PrimarySourceSearchQuery, 'work' | 'author' | 'startYear' | 'endYear'>): {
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
