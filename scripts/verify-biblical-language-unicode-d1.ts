import { passageCorpusExpectations } from './passage-corpus-expectations.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BiblicalLanguageUnicodeCorrectionLedger } from './biblical-language-unicode-correction.js';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export function verifyBiblicalLanguageUnicodeD1(
  root: string,
  db: Database.Database,
  expectedCounts: Record<string, number>,
): { sourceCells: number; d1Cells: number; rows: number } {
  const ledger = JSON.parse(readFileSync(
    join(root, 'data/biblical-languages/UNICODE-CORRECTION.json'),
    'utf8',
  )) as BiblicalLanguageUnicodeCorrectionLedger;
  assert(ledger.strongs.length === 9 && ledger.morphology.length === 237,
    'Unicode D1 verifier requires the exact 9 + 237 source-cell ledger');

  let d1Cells = 0;
  for (const correction of ledger.strongs) {
    assert(['lemma', 'translit'].includes(correction.field), `Invalid Strong's correction field: ${correction.field}`);
    const column = correction.field === 'translit' ? 'transliteration' : 'lemma';
    for (const table of ['strongs', 'strongs_fts']) {
      const row = db.prepare(`SELECT ${column} AS value FROM ${table} WHERE strongs_number = ?`)
        .get(correction.strongsNumber) as { value?: unknown } | undefined;
      assert(row?.value === correction.after,
        `Corrected D1 ${table}.${column} drift for ${correction.strongsNumber}`);
      d1Cells++;
    }
  }
  for (const correction of ledger.morphology) {
    assert(['text', 'lemma'].includes(correction.field), `Invalid morphology correction field: ${correction.field}`);
    const column = correction.field === 'text' ? 'word_text' : 'lemma';
    const row = db.prepare(
      `SELECT ${column} AS value FROM morphology
        WHERE book = ? AND chapter = ? AND verse = ? AND position = ?`,
    ).get(correction.book, correction.chapter, correction.verse, correction.position) as { value?: unknown } | undefined;
    assert(row?.value === correction.after,
      `Corrected D1 morphology.${column} drift at ${correction.book} ${correction.chapter}:${correction.verse}#${correction.position}`);
    d1Cells++;
  }
  assert(d1Cells === ledger.contract.d1Cells && d1Cells === 255, `Unicode D1 cell projection drift: ${d1Cells}`);

  for (const [table, columns] of [
    ['strongs', ['strongs_number', 'testament', 'lemma', 'transliteration', 'pronunciation', 'definition', 'derivation']],
    ['strongs_fts', ['strongs_number', 'lemma', 'transliteration', 'definition']],
    ['morphology', ['book', 'word_text', 'lemma', 'strongs_number', 'morph_code', 'gloss']],
  ] as const) {
    const predicate = columns.map(column => `instr(COALESCE(${column}, ''), char(65533)) > 0`).join(' OR ');
    const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE ${predicate}`).get() as { count: number };
    assert(row.count === 0, `${table} contains ${row.count} rows with Unicode replacement characters`);
  }

  let rows = 0;
  for (const [table, expected] of Object.entries(expectedCounts)) {
    assert(/^[a-z_]+$/.test(table), `Invalid expected-count table: ${table}`);
    const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number };
    assert(row.count === expected, `Unicode D1 verifier row-count drift for ${table}`);
    rows += row.count;
  }
  const derivedUsageRows = ['strongs_usage_stats', 'strongs_book_stats', 'strongs_form_stats']
    .reduce((sum, table) => sum + (expectedCounts[table] ?? 0), 0);
  const ubsSemanticRows = [
    'ubs_semantic_artifacts', 'ubs_semantic_sources', 'ubs_semantic_domains',
    'ubs_semantic_entries', 'ubs_semantic_entry_identities', 'ubs_semantic_senses',
    'ubs_semantic_sense_domains', 'ubs_semantic_reference_evidence',
    'ubs_semantic_normalized_coordinates',
  ].reduce((sum, table) => sum + (expectedCounts[table] ?? 0), 0);
  const historicalSourceRows = [
    'historical_document_delivery_profiles',
    'historical_section_identities',
    'historical_section_aliases',
    'historical_source_packs',
    'historical_works',
    'historical_editions',
    'historical_source_artifacts',
    'historical_edition_sections',
    'historical_edition_sections_fts',
  ].reduce((sum, table) => sum + (expectedCounts[table] ?? 0), 0);
  const historicalTransform10Rows = [
    'historical_edition_hierarchies',
    'historical_edition_hierarchy_bodies',
    'historical_edition_hierarchy_nodes',
    'historical_edition_hierarchy_bodies_fts',
  ].reduce((sum, table) => sum + (expectedCounts[table] ?? 0), 0);
  const historicalPublicationRows = expectedCounts.historical_hierarchy_publications ?? 0;
  const historicalSectionedPublicationRows = expectedCounts.historical_sectioned_publications ?? 0;
  const historicalCorpusSealRows = expectedCounts.historical_corpus_seal ?? 0;
  assert(ubsSemanticRows === 549_458, `UBS semantic canonical-source row-count drift: ${ubsSemanticRows}`);
  const markers = db.prepare(`SELECT
    (SELECT value FROM theologai_metadata WHERE key = 'schema_version') AS schemaVersion,
    (SELECT value FROM theologai_metadata WHERE key = 'corpus_manifest_sha256') AS identity`
  ).get() as { schemaVersion: string; identity: string };
  const corpus = passageCorpusExpectations(markers.schemaVersion, markers.identity, expectedCounts);
  const passageRows = (expectedCounts.historical_passages ?? 0) + (expectedCounts.historical_scripture_citations ?? 0);
  assert(historicalSourceRows === (corpus?.historicalSourceRows ?? 12_925), `Historical reviewed-source-pack lineage row-count drift: ${historicalSourceRows}`);
  assert(historicalTransform10Rows === 9_554, `Active four-part Aquinas hierarchy row-count drift: ${historicalTransform10Rows}`);
  assert(historicalPublicationRows === 1, `Active Aquinas publication row-count drift: ${historicalPublicationRows}`);
  assert(historicalSectionedPublicationRows === 0,
    `Transform 12 dormant sectioned-publication seam row-count drift: ${historicalSectionedPublicationRows}`);
  assert(historicalCorpusSealRows === 1, `Transform 12 corpus seal row-count drift: ${historicalCorpusSealRows}`);
  assert(rows - derivedUsageRows === (corpus?.baseRows ?? 864_229) + passageRows + ubsSemanticRows + historicalSourceRows
    + historicalTransform10Rows + historicalPublicationRows
    + historicalSectionedPublicationRows + historicalCorpusSealRows,
    `Unicode D1 canonical-source row-count drift: ${rows - derivedUsageRows}`);
  return { sourceCells: ledger.contract.sourceCells, d1Cells, rows };
}
