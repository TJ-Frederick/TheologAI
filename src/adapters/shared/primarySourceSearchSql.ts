import type { PrimarySourceSearchMatch, PrimarySourceSelection } from '../../services/historical/primarySourceTypes.js';
import { CLASSIC_TEXT_LIMITS } from '../../kernel/classicTextContract.js';

export const LOCAL_PRIMARY_SOURCE_SEARCH_SQL = `SELECT ds.id, ds.document_id, ds.section_number, ds.title, ds.content, ds.topics,
       i.section_key, i.source_ordinal,
       d.title AS document_title, d.type AS document_type, d.date AS document_date, d.metadata AS document_metadata
  FROM sections_fts
  JOIN document_sections ds ON ds.id = sections_fts.rowid
  JOIN historical_section_identities i ON i.document_section_id = ds.id AND i.document_id = ds.document_id
  JOIN documents d ON d.id = ds.document_id
 WHERE sections_fts MATCH ?
 ORDER BY rank, ds.id
 LIMIT ?`;

export const LOCAL_PRIMARY_SOURCE_WORK_DIVERSE_SEARCH_SQL = workDiverseSql();

// One JSON-array bind keeps scoped searches below D1's 100-parameter ceiling;
// json_each is available in both Cloudflare D1 and the local SQLite runtime.
export function localPrimarySourceScopedSearchSql(documentCount: number): string {
  if (!Number.isSafeInteger(documentCount) || documentCount < 1 || documentCount > CLASSIC_TEXT_LIMITS.workCount) {
    throw new Error(`Local primary-source document scope must contain 1..${CLASSIC_TEXT_LIMITS.workCount} documents`);
  }
  return `SELECT ds.id, ds.document_id, ds.section_number, ds.title, ds.content, ds.topics,
       i.section_key, i.source_ordinal,
       d.title AS document_title, d.type AS document_type, d.date AS document_date, d.metadata AS document_metadata
  FROM sections_fts
  JOIN document_sections ds ON ds.id = sections_fts.rowid
  JOIN historical_section_identities i ON i.document_section_id = ds.id AND i.document_id = ds.document_id
  JOIN documents d ON d.id = ds.document_id
 WHERE sections_fts MATCH ?
   AND ds.document_id IN (SELECT value FROM json_each(?) WHERE type = 'text')
 ORDER BY rank, ds.id
 LIMIT ?`;
}

export function localPrimarySourceWorkDiverseScopedSearchSql(documentCount: number): string {
  if (!Number.isSafeInteger(documentCount) || documentCount < 1 || documentCount > CLASSIC_TEXT_LIMITS.workCount) {
    throw new Error(`Local primary-source document scope must contain 1..${CLASSIC_TEXT_LIMITS.workCount} documents`);
  }
  return workDiverseSql(`
       AND ds.document_id IN (SELECT value FROM json_each(?) WHERE type = 'text')`);
}

export function localPrimarySourceSearchSql(selection: PrimarySourceSelection, documentCount?: number): string {
  if (selection === 'relevance') {
    return documentCount === undefined ? LOCAL_PRIMARY_SOURCE_SEARCH_SQL : localPrimarySourceScopedSearchSql(documentCount);
  }
  if (selection === 'work_diversity') {
    return documentCount === undefined ? LOCAL_PRIMARY_SOURCE_WORK_DIVERSE_SEARCH_SQL : localPrimarySourceWorkDiverseScopedSearchSql(documentCount);
  }
  throw new Error('Local primary-source selection is invalid');
}

/**
 * Deterministic round-robin selection: the best section from every matching
 * work precedes every second-best section, then every third-best section.
 * Relevance and the stable section row id break ties within each round.
 * Check canonical eligibility before ranking and load text only for winners.
 * CROSS JOIN keeps the bounded winner set on the outside of SQLite's lookups.
 */
function workDiverseSql(scope = ''): string {
  return `WITH matching_sections AS (
    SELECT ds.id, ds.document_id, bm25(sections_fts) AS relevance_rank
      FROM sections_fts
      JOIN document_sections ds ON ds.id = sections_fts.rowid
      JOIN historical_section_identities i ON i.document_section_id = ds.id AND i.document_id = ds.document_id
      JOIN documents d ON d.id = ds.document_id
     WHERE sections_fts MATCH ?${scope}
  ), ranked_sections AS (
    SELECT id, document_id, relevance_rank, ROW_NUMBER() OVER (
      PARTITION BY document_id ORDER BY relevance_rank, id
    ) AS work_rank
      FROM matching_sections
  ), winners AS (
    SELECT id, document_id, work_rank, relevance_rank
      FROM ranked_sections
     ORDER BY work_rank, relevance_rank, id
     LIMIT ?
  )
  SELECT ds.id, ds.document_id, ds.section_number, ds.title, ds.content, ds.topics,
         i.section_key, i.source_ordinal,
         d.title AS document_title, d.type AS document_type, d.date AS document_date,
         d.metadata AS document_metadata
    FROM winners w
    CROSS JOIN document_sections ds ON ds.id = w.id
    CROSS JOIN historical_section_identities i ON i.document_section_id = w.id AND i.document_id = w.document_id
    CROSS JOIN documents d ON d.id = w.document_id
   ORDER BY w.work_rank, w.relevance_rank, w.id`;
}

/** Compose only quoted FTS5 literals; caller text can never become FTS syntax. */
export function composeLocalPrimarySourceFtsQuery(text: string, match: PrimarySourceSearchMatch, relaxed = false): string {
  const quote = (value: string): string => `"${value.replaceAll('"', '""')}"`;
  const normalized = text.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (match === 'phrase') return quote(normalized);
  const terms = normalized.split(' ').map(quote);
  if (!relaxed || terms.length <= 2) return terms.join(' AND ');
  // At least n-1 matches. At most twelve alternatives in one bound MATCH,
  // retaining BM25 ordering and the same work filters and lookahead.
  if (terms.length > 12) throw new Error('Too many terms for relaxed search');
  return terms.map((_, omit) => '(' + terms.filter((_, i) => i !== omit).join(' AND ') + ')').join(' OR ');
}

/** Only malformed FTS query syntax is a legitimate empty-search result. */
export function isFtsSyntaxError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /(?:\bfts5?\b.*\bsyntax\b|\bsyntax\b.*\bfts5?\b)/iu.test(message);
}

// 0011 repeats work composition on every indexed passage. Seek the first
// ordinal through the unique (work, ordinal) index, including undated works.
export const HIERARCHY_CATALOG_SQL = `SELECT h.public_slug AS id, h.title,
    h.metadata_json AS metadata, h.coverage_json AS coverage,
    p.composition_start AS startYear, p.composition_end AS endYear
  FROM historical_hierarchy_publications h
  JOIN historical_edition_hierarchies a ON a.hierarchy_id=h.hierarchy_id
  LEFT JOIN historical_passages p ON p.work=h.public_slug AND p.ordinal=1 AND p.hierarchy_id=h.hierarchy_id
  WHERE h.activation_state='active' AND a.availability='local_only_active'
    AND json_extract(a.provenance_json,'$.status')='local_only_active'
  ORDER BY h.public_slug`;

// Only matching active, direct bodies. Keep rank local to this FTS index.
// snippet() must run in the MATCH scope, before optional per-work ranking.
export function hierarchyPrimarySourceSql(selection: PrimarySourceSelection) {
  const hits = `SELECT h.public_slug AS id,n.node_key AS nodeKey,n.label AS label,
    b.source_ordinal AS ordinal,
    bm25(historical_edition_hierarchy_bodies_fts,0,0,8,1) AS score,
    substr(snippet(historical_edition_hierarchy_bodies_fts,3,'','','…',24),1,500) AS snippet
    FROM historical_edition_hierarchy_bodies_fts
    JOIN historical_edition_hierarchy_bodies b ON b.rowid=historical_edition_hierarchy_bodies_fts.rowid
    JOIN historical_edition_hierarchy_nodes n ON n.hierarchy_id=b.hierarchy_id AND n.body_key=b.body_key
    JOIN historical_hierarchy_publications h ON h.hierarchy_id=b.hierarchy_id
    WHERE historical_edition_hierarchy_bodies_fts MATCH ? AND h.activation_state='active'
      AND h.public_slug IN (SELECT value FROM json_each(?))`;
  return selection === 'work_diversity'
    ? `WITH hits AS MATERIALIZED (${hits}) SELECT * FROM hits
       ORDER BY row_number() OVER (PARTITION BY id ORDER BY score,ordinal),score,id,ordinal LIMIT ?`
    : hits + ' ORDER BY score,id,ordinal LIMIT ?';
}
