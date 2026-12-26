/**
 * classic_text_lookup tool handler (v2).
 *
 * Local historical-document search and browsing.
 */

import { selectCatalogScope } from '../../services/historical/LocalPrimarySourceSearchProvider.js';
import type { HistoricalHierarchyService } from '../../services/historical/HistoricalHierarchyService.js';
import type { ToolHandler } from '../../kernel/types.js';
import type { HistoricalDocumentService } from '../../services/historical/HistoricalDocumentService.js';
import {
  formatDocumentList,
  formatDocumentSections,
  formatSearchResults,
  formatCompleteDocumentSectionIndex,
} from '../../formatters/historicalFormatter.js';
import { handleToolError, ValidationError } from '../../kernel/errors.js';
import { classicTextsOutputSchema } from '../../mcp/schemas/classicTexts.js';
import {
  MIXED_CLASSIC_TEXT_EVIDENCE_POLICY,
  presentClassicTextCatalog,
  presentClassicTextDirectory,
  presentClassicTextSearch,
  presentClassicTextSectionedLanding,
  presentClassicTextWork,
  validateClassicTextsOutputSemantics,
} from '../../presenters/classicTextsStructured.js';
import type { ResourceLink } from '@modelcontextprotocol/server';
import { CLASSIC_TEXT_LIMITS } from '../../kernel/classicTextContract.js';
import {
  decodeHistoricalSectionedOnlyCursor,
  encodeHistoricalSectionedOnlyCursor,
  HistoricalSectionedOnlyCursorError,
  HISTORICAL_SECTIONED_ONLY_LOOKAHEAD,
  HISTORICAL_SECTIONED_ONLY_PAGE_SIZE,
} from '../../kernel/historicalSectionedDelivery.js';
import { formatSectionedDocumentDirectory, formatSectionedDocumentLanding } from '../../formatters/historicalFormatter.js';

export function createClassicTextsHandler(historicalService: HistoricalDocumentService, hierarchy?: HistoricalHierarchyService): ToolHandler {
  return {
    name: 'classic_text_lookup',
      description: 'Search and browse the locally indexed historical-document collection. Every public section locator uses its canonical source-first section key and source ordinal. Reviewed sectioned-only editions return a bounded landing or 32-entry metadata directory; canonical passages provide bounded excerpts and exact-section resources provide the complete source. Continue a long passage with its revision and nextOffset as offset. Use scripture for filtered printed citations. Remote CCEL document bodies are not retrieved or republished.',
    inputSchema: {
      type: 'object',
      description: 'Flat mode fields are intentionally shown together for client discoverability; choose exactly one mode, with cross-field validity enforced strictly by the handler.',
      minProperties: 1,
      properties: {
        ref: { type: 'string', minLength: 1, maxLength: 160, description: 'Exact edition passage. Examples: work calvin-institutes, ref 3.21.5; work summa-theologiae, ref I.q2.a3.objection1. Use relatedRefs to read the answer or corresponding reply.' },
        contextWindow: { type: 'integer', minimum: 0, maximum: 1, description: 'Include one preceding and following passage when set to 1.' },
        offset: { type: 'integer', minimum: 0, description: 'Zero-based Unicode code-point offset within an exact passage. Use nextOffset with revision to continue. Neighbors are returned only at offset zero.' },
        revision: { type: 'string', pattern: '^[a-f0-9]{64}$', description: 'Copy the selected passage revision unchanged when continuing.' },
        scripture: { type: 'string', minLength: 1, maxLength: 100, description: 'Find explicit printed citations by composition date, undated last. Optionally filter by exact work, author and inclusive overlapping composition years.' },
        author: { type: 'string', minLength: 1, maxLength: 100, description: 'Exact catalog creator name for scripture lookup.' },
        startYear: { type: 'integer', minimum: -5000, maximum: 3000, description: 'First composition year for scripture lookup.' },
        endYear: { type: 'integer', minimum: -5000, maximum: 3000, description: 'Last composition year for scripture lookup.' },
        work: { type: 'string', minLength: 1, maxLength: 256, description: 'Named local document slug or title (e.g., "nicene-creed").' },
        query: { type: 'string', minLength: 1, maxLength: 500, description: 'Stemmed all-term search across local historical documents. Use the returned cursor to continue the same query; returned snippets are discovery-only.' },
        listWorks: { type: 'boolean', const: true, description: 'List locally indexed historical documents. Use alone and set true.' },
        browseSections: { type: 'boolean', const: true, description: 'List a compact exact-section resource index for a local work. Use with a work identifier and no section or query.' },
        cursor: { type: 'string', minLength: 1, maxLength: 2048, pattern: '^[A-Za-z0-9_-]+$', description: 'Opaque continuation for the same search query or section directory. Preserve the returned cursor unchanged.' },
      },
      additionalProperties: false,
    },
    outputSchema: classicTextsOutputSchema,
    validateStructuredOutput: validateClassicTextsOutputSemantics,
    annotations: {
      readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false,
    },

    handler: async (params) => {
      try {
        validateMode(params);
        if (typeof params.ref === 'string') {
          const name = (params.work as string).trim();
          const hierarchyWork = hierarchy && selectCatalogScope(await hierarchy.listCatalogDocuments(), { work: name }).documents[0];
          const work = hierarchyWork?.id ?? (/^(?:ST|Summa[ -]Theologiae)$/i.test(name)
            ? 'summa-theologiae' : (await historicalService.findDocument(name))?.id);
          if (!work) throw new ValidationError('work', 'No locally indexed historical document matches "' + name + '".');
          const radius = Number(params.contextWindow ?? 0);
          const passage = await historicalService.readPassage(work, params.ref, radius,
            Number(params.offset ?? 0), params.revision as string | undefined);
          return {
            structuredContent: { schemaVersion: '2', kind: 'classic_text_lookup', mode: 'passage', evidencePolicy: { ...MIXED_CLASSIC_TEXT_EVIDENCE_POLICY, selectedContentAccess: 'passage_and_mcp_resource_read' }, passage },
            content: [{ type: 'text', text: passage.passages.map(row => [row.work + ' ' + row.ref + ' (' + row.role + ')', row.text.split('\n').map(line => '    ' + line).join('\n'),
                ...(row.revision ? ['Excerpt [' + row.offset + ', ' + row.endOffset + ') of ' + row.characters + ' code points.',
                  ...(row.nextOffset ? ['Continue with offset ' + row.nextOffset + ' and revision ' + row.revision + '.'] : [])] : []), row.sourceUri].join('\n\n')).join('\n\n') },
              ...passage.passages.map(row => ({ type: 'resource_link' as const, name: row.work + ' ' + row.ref, uri: 'theologai://passages/' + row.work + '/' + row.ref, mimeType: 'application/json' }))],
          };
        }
        if (typeof params.scripture === 'string') {
          const scope = Object.keys(params).length > 1 ? selectCatalogScope([
            ...await historicalService.listDocuments(), ...(await hierarchy?.listCatalogDocuments() ?? []),
          ], params) : undefined;
          const citations = await historicalService.scriptureCitations(params.scripture, scope?.documents.map(doc => doc.id));
          const catena = { ...citations, ...(scope?.notices.length ? { notices: scope.notices } : {}) };
          const lines = catena.hits.map(hit => hit.work + ' ' + hit.ref + ' — ' + hit.printed + ' — ' + hit.passageUri);
          return { structuredContent: { schemaVersion: '2', kind: 'classic_text_lookup', mode: 'catena', evidencePolicy: MIXED_CLASSIC_TEXT_EVIDENCE_POLICY, catena },
            content: [{ type: 'text', text: ['Explicit printed citations for ' + catena.reference, ...(catena.notices ?? []), ...lines,
              ...(!lines.length ? ['No indexed printed citation found.'] : []), ...(catena.more ? ['Additional citations exist.'] : [])].join('\n') },
              ...catena.hits.slice(0, 10).map(hit => ({ type: 'resource_link' as const, name: hit.work + ' ' + hit.ref, uri: hit.passageUri, mimeType: 'application/json' }))] };
        }
        // List works
        if (params.listWorks) {
          const profiles = await historicalService.listDocumentsWithProfiles();
          const presented = presentClassicTextCatalog(profiles);
          return {
            content: [{ type: 'text', text: formatDocumentList(profiles.map(({ document }) => document)) }],
            structuredContent: presented,
          };
        }

        // Browse a specific document
        if (params.work && params.browseSections) {
          const doc = await historicalService.getDocument(params.work as string);
          const profile = await historicalService.getDeliveryProfile(doc.id);
          if (profile.deliveryMode === 'sectioned_only') {
            let after;
            if (params.cursor !== undefined) {
              try {
                after = decodeHistoricalSectionedOnlyCursor(params.cursor as string, profile);
              } catch (error) {
                if (error instanceof HistoricalSectionedOnlyCursorError) {
                  throw new ValidationError('cursor', 'Historical section browse cursor is malformed, stale, or non-canonical.');
                }
                throw error;
              }
            }
            if (after && !await historicalService.hasHistoricalSectionBoundary(doc.id, after)) {
              throw new ValidationError('cursor', 'Historical section browse cursor does not name a current section boundary.');
            }
            const rows = await historicalService.browseHistoricalSectionSummaries(doc.id, after, HISTORICAL_SECTIONED_ONLY_LOOKAHEAD);
            const page = rows.slice(0, HISTORICAL_SECTIONED_ONLY_PAGE_SIZE);
            const last = page.at(-1);
            const nextCursor = rows.length > page.length && last
              ? encodeHistoricalSectionedOnlyCursor(profile, last)
              : undefined;
            const presented = presentClassicTextDirectory({ document: doc, profile, sections: page, nextCursor });
            return {
              content: [
                { type: 'text', text: formatSectionedDocumentDirectory(doc, page, nextCursor) },
                ...sectionResourceLinks(presented.directory.sections),
              ],
              structuredContent: presented,
            };
          }
          if (params.cursor !== undefined) {
            throw new ValidationError('cursor', 'cursor is available only for sectioned-only browsing.');
          }
          const sections = await historicalService.browseHistoricalSectionSummaries(doc.id, undefined, CLASSIC_TEXT_LIMITS.sectionsPerWork + 1);
          const presented = presentClassicTextDirectory({ document: doc, profile, sections });
          return {
            content: [
              { type: 'text', text: formatCompleteDocumentSectionIndex(doc, sections) },
              ...sectionResourceLinks(presented.directory.sections),
            ],
            structuredContent: presented,
          };
        }

        // Look up a specific local document
        if (params.work && !params.query) {
          const doc = await historicalService.findDocument(params.work as string);
          if (!doc) {
            throw new ValidationError('work', `No locally indexed historical document matches "${params.work}".`);
          }
          const profile = await historicalService.getDeliveryProfile(doc.id);
          if (profile.deliveryMode === 'sectioned_only') {
            const presented = presentClassicTextSectionedLanding(doc, profile);
            return {
              content: [
                { type: 'text', text: formatSectionedDocumentLanding(doc, profile) },
                resourceLink(presented.landing.work.resource, doc.title, 'Bounded historical-document landing metadata.'),
              ],
              structuredContent: presented,
            };
          }
          const sections = await historicalService.getSections(doc.id);
          const presented = presentClassicTextWork({ document: doc, sections });
          return {
            content: [
              { type: 'text', text: formatDocumentSections(doc, sections) },
              resourceLink(presented.document.work.resource, doc.title, 'Complete local historical document.'),
            ],
            structuredContent: presented,
          };
        }

        // Search by query
        if (params.query) {
          // Search local docs first
          const query = params.query as string;
          const offset = params.cursor === undefined ? 0 : await readSearchOffset(query, params.cursor);
          const localResults = await historicalService.searchResolvedSections(query, CLASSIC_TEXT_LIMITS.searchLookahead, offset);
          const nextCursor = localResults.length > CLASSIC_TEXT_LIMITS.searchHits
            ? await searchCursor(query, offset + CLASSIC_TEXT_LIMITS.searchHits) : undefined;
          const profiles = new Map(await Promise.all([...new Set(localResults.map(result => result.document.id))]
            .map(async id => [id, await historicalService.getDeliveryProfile(id)] as const)));
          const presented = presentClassicTextSearch(query, localResults, profiles, nextCursor);
          if (localResults.length > 0) {
            return {
              content: [
                {
                  type: 'text',
                  text: formatSearchResults(
                    query,
                    localResults,
                    [],
                    presented.search.hits.map(hit => hit.discoverySnippet),
                  ),
                },
                ...searchResourceLinks(presented.search.hits),
              ],
              structuredContent: presented,
            };
          }

          return {
            content: [{ type: 'text', text: `No results found for "${query}".` }],
            structuredContent: presented,
          };
        }

        throw new ValidationError('mode', 'Choose exactly one mode: list local works, search local documents, or browse a local work.');
      } catch (error) {
        return handleToolError(error as Error);
      }
    },
  };
}

type Locator = { uri: string; resourceSizeBytes?: number };
type SectionWithResource = { sectionKey: string; sourceOrdinal: number; legacyDisplayLabel: string; heading: string; resource: Locator };

function sectionResourceLinks(sections: SectionWithResource[]): ResourceLink[] {
  return sections.slice(0, CLASSIC_TEXT_LIMITS.nativeDirectoryLinks).map(section => resourceLink(
    section.resource,
    section.heading || section.legacyDisplayLabel || `Section ${section.sourceOrdinal}`,
    'Exact locally hosted historical-document section.',
  ));
}

function searchResourceLinks(hits: Array<{ section: SectionWithResource }>): ResourceLink[] {
  return hits.map(hit => resourceLink(
    hit.section.resource,
    hit.section.heading || hit.section.legacyDisplayLabel || `Section ${hit.section.sourceOrdinal}`,
    'Exact local section selected by classic-text discovery.',
  ));
}

function resourceLink(locator: Locator, title: string, description: string): ResourceLink {
  // The declared MCP SDK exposes standard Resource.size. Retain it at runtime
  // even if a stale local SDK type definition omits the optional field.
  return {
    type: 'resource_link',
    uri: locator.uri,
    name: locator.uri.replace('theologai://documents/', 'classic-text/'),
    title,
    description,
    mimeType: 'text/markdown',
    ...(locator.resourceSizeBytes === undefined ? {} : { size: locator.resourceSizeBytes }),
    ...(locator.resourceSizeBytes === undefined
      ? {}
      : { _meta: { 'theologai/resourceSizeBytes': locator.resourceSizeBytes } }),
    annotations: { audience: ['assistant'] },
  } as ResourceLink & { size?: number };
}

// The corpus is immutable during a release. Bind each offset to the query and
// search revision so a cursor cannot silently resume a different result set.
async function searchCursor(query: string, offset: number): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(query));
  const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
  return 's14_' + offset + '_' + hash;
}

async function readSearchOffset(query: string, cursor: unknown): Promise<number> {
  const match = typeof cursor === 'string' && /^s14_([1-9]\d{0,6})_[a-f0-9]{64}$/.exec(cursor);
  const offset = match ? Number(match[1]) : 0;
  if (!offset || offset % CLASSIC_TEXT_LIMITS.searchHits || cursor !== await searchCursor(query, offset)) {
    throw new ValidationError('cursor', 'Search cursor is invalid for this query.');
  }
  return offset;
}

function validateMode(params: Record<string, unknown>): void {
  const keys = Object.keys(params);
  const allowed = new Set(['work', 'query', 'listWorks', 'browseSections', 'cursor', 'ref', 'contextWindow', 'scripture', 'offset', 'revision', 'author', 'startYear', 'endYear']);
  const unknown = keys.find(key => !allowed.has(key));
  if (unknown) {
    throw new ValidationError(unknown, `Unknown argument "${unknown}". Choose one of the advertised classic-text modes.`);
  }

  const has = (key: string): boolean => Object.prototype.hasOwnProperty.call(params, key);
  if (keys.length === 0) {
    throw new ValidationError('mode', 'Choose a classic-text lookup mode.');
  }

  if (has('scripture')) {
    const validYear = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= -5000 && value <= 3000;
    if (keys.some(key => !['scripture', 'work', 'author', 'startYear', 'endYear'].includes(key))
      || typeof params.scripture !== 'string' || !params.scripture.trim() || params.scripture.length > 100
      || (has('work') && (typeof params.work !== 'string' || !params.work.trim() || params.work.length > 256))
      || (has('author') && (typeof params.author !== 'string' || !params.author.trim() || params.author.length > 100))
      || (has('startYear') && !validYear(params.startYear)) || (has('endYear') && !validYear(params.endYear))
      || Number(params.startYear) > Number(params.endYear)) {
      throw new ValidationError('scripture', 'Supply a verse with optional work, author and inclusive overlapping composition years.');
    }
    return;
  }
  if (has('author') || has('startYear') || has('endYear')) throw new ValidationError('scripture', 'These filters require scripture.');
  if (has('ref') || has('contextWindow') || has('offset') || has('revision')) {
    if (typeof params.work !== 'string' || !params.work.trim() || params.work.length > 256
      || typeof params.ref !== 'string' || !/^[a-zA-Z0-9._:-]{1,160}$/.test(params.ref)
      || keys.some(key => !['work', 'ref', 'contextWindow', 'offset', 'revision'].includes(key))
      || (has('offset') && (!Number.isSafeInteger(params.offset) || Number(params.offset) < 0))
      || (has('revision') && (typeof params.revision !== 'string' || !/^[a-f0-9]{64}$/.test(params.revision)))
      || (has('contextWindow') && params.contextWindow !== 0 && params.contextWindow !== 1)) {
      throw new ValidationError('ref', 'Supply a local work name or slug and an exact passage reference, with optional contextWindow 0 or 1.');
    }
    return;
  }
  if (has('cursor') && !has('query') && (!has('work') || params.browseSections !== true)) {
    throw new ValidationError('cursor', 'cursor requires work and browseSections=true.');
  }

  if (has('listWorks')) {
    if (params.listWorks !== true || keys.length !== 1) {
      throw new ValidationError('listWorks', 'listWorks must be true and cannot be combined with another mode.');
    }
    return;
  }

  if (has('query')) {
    if (typeof params.query !== 'string' || params.query.trim().length < 1 || params.query.length > 500) {
      throw new ValidationError('query', 'query must be a non-empty string of no more than 500 characters.');
    }
    if (keys.some(key => key !== 'query' && key !== 'cursor')) {
      throw new ValidationError('mode', 'query is the local-search mode and cannot be combined with work, listWorks, or browseSections.');
    }
    return;
  }

  if (has('browseSections')) {
    if (params.browseSections !== true || typeof params.work !== 'string' || params.work.trim().length < 1
      || !has('work') || keys.length < 2 || keys.length > 3
      || (has('cursor') && (typeof params.cursor !== 'string' || !/^[A-Za-z0-9_-]{1,2048}$/.test(params.cursor)))) {
      throw new ValidationError('browseSections', 'browseSections=true requires a local work identifier and optional opaque cursor only.');
    }
    if (params.work.length > 256) {
      throw new ValidationError('work', 'work must be a non-empty named local document slug or title.');
    }
    return;
  }

  if (!has('work') || typeof params.work !== 'string' || params.work.trim().length < 1 || params.work.length > 256) {
    throw new ValidationError('work', 'work must be a non-empty named local document slug or title.');
  }
}
