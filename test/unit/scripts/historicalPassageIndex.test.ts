import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { expect, it } from 'vitest';
import { explicitScriptureCitations, indexHistoricalPassages } from '../../../scripts/index-historical-passages.js';
import { EXPLICIT_CITATIONS, PASSAGE_WINDOW } from '../../../src/adapters/shared/historicalPassages.js';
import type { HistoricalCitation, HistoricalPassage } from '../../../src/kernel/historicalPassage.js';

it('preserves the printed witness and distinguishes a verse list from a second chapter', () => {
  const printed = 'ROM. x. 5, 6, 7, 8';
  const hits = [...explicitScriptureCitations('😀 ' + printed + '. See Matt. vi. 24–25; John 3:16, 4:2.')];
  expect(hits.slice(0, 4).map(hit => [hit.printed, hit.position, hit.first])).toEqual(
    [5, 6, 7, 8].map(verse => [printed, 2, verse]));
  expect(hits.at(-1)?.printed).toBe('John 3:16');
  expect(hits.slice(4).map(hit => [hit.chapter, hit.first, hit.last])).toEqual([[6, 24, 25], [3, 16, 16]]);
  expect([...explicitScriptureCitations('Rom. iiii. 3; Romans 5:99')]).toEqual([]);
});

it('reads the numbered body in context and centers a citation excerpt inside its original passage', () => {
  const db = new Database(':memory:');
  try {
    db.exec(`
      CREATE TABLE documents(id TEXT PRIMARY KEY,metadata TEXT);
      CREATE TABLE document_sections(id INTEGER PRIMARY KEY,content TEXT);
      CREATE TABLE historical_section_identities(document_id TEXT, section_key TEXT, document_section_id INTEGER,source_ordinal INTEGER);
      CREATE TABLE historical_hierarchy_publications(public_slug TEXT,hierarchy_id TEXT,activation_state TEXT);
      CREATE TABLE historical_edition_hierarchy_nodes(hierarchy_id TEXT,node_key TEXT,body_key TEXT,flat_ordinal INTEGER);
      CREATE TABLE historical_edition_hierarchy_bodies(hierarchy_id TEXT,body_key TEXT,content TEXT, UNIQUE(hierarchy_id,body_key));
      CREATE VIRTUAL TABLE sections_fts USING fts5(content);
    `);
    // The derived FTS migration also expects the immutable source columns.
    db.exec('ALTER TABLE document_sections ADD COLUMN title TEXT; ALTER TABLE document_sections ADD COLUMN topics TEXT');
    db.exec(readFileSync('migrations/0011_historical_passage_index.sql', 'utf8'));
    const body = '1. Outline\n2. A summary\n1. First body.\n2. ' + '😀 text '.repeat(140) + 'Rom. v. 12.\n3. Last body.';
    db.prepare('INSERT INTO documents VALUES (?,?)').run('calvin-institutes', '{"catalog":{"composition":{"startYear":1559,"endYear":1559}}}');
    db.prepare('INSERT INTO document_sections(id,content) VALUES(1,?)').run(body);
    db.prepare('INSERT INTO historical_section_identities VALUES(?,?,1,1)').run('calvin-institutes', 'book-3-chapter-21');
    indexHistoricalPassages(db);
    const passages = db.prepare(PASSAGE_WINDOW).all(1, 1, 'calvin-institutes', '3.21.2') as HistoricalPassage[];
    expect(passages.map(row => row.ref)).toEqual(['3.21.1', '3.21.2', '3.21.3']);
    expect(passages[0].text).toContain('First body');
    const citations = db.prepare(EXPLICIT_CITATIONS).all(45, 5, 12, 12) as HistoricalCitation[];
    expect(citations).toHaveLength(1);
    expect(citations[0]).toMatchObject({ ref: '3.21.2', printed: 'Rom. v. 12', compositionStart: 1559,
      passageUri: 'theologai://passages/calvin-institutes/3.21.2' });
    expect(citations[0].excerpt).toContain(citations[0].printed);
    expect(citations[0].excerpt).not.toContain('Last body');
  } finally { db.close(); }
});
