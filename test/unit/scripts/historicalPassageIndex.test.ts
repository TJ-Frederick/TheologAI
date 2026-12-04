import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { expect, it } from 'vitest';
import { explicitScriptureCitations, indexHistoricalPassages, trentCanonRefs } from '../../../scripts/index-historical-passages.js';
import { EXPLICIT_CITATIONS, PASSAGE_WINDOW, passageWindowSql } from '../../../src/adapters/shared/historicalPassages.js';
import type { HistoricalCitation, HistoricalPassage } from '../../../src/kernel/historicalPassage.js';

it('preserves the printed witness and distinguishes a verse list from a second chapter', () => {
  const printed = 'ROM. x. 5, 6, 7, 8';
  const hits = [...explicitScriptureCitations('😀 ' + printed + '. See Matt. vi. 24–25; John 3:16, 4:2.')];
  expect(hits.slice(0, 4).map(hit => [hit.printed, hit.position, hit.first])).toEqual(
    [5, 6, 7, 8].map(verse => [printed, 2, verse]));
  expect(hits.at(-1)?.printed).toBe('John 3:16');
  expect(hits.slice(4).map(hit => [hit.chapter, hit.first, hit.last])).toEqual([[6, 24, 25], [3, 16, 16]]);
  expect([...explicitScriptureCitations('Rom. 5:12: Therefore...')]).toMatchObject([{ printed: 'Rom. 5:12', first: 12 }]);
  expect([...explicitScriptureCitations('John 3:16–4:2')]).toEqual([]);
  expect([...explicitScriptureCitations('Rom. iiii. 3; Romans 5:99')]).toEqual([]);
});

function indexDatabase() {
  const db = new Database(':memory:');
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
  return db;
}

it('reads the numbered body in context and centers a citation excerpt inside its original passage', () => {
  const db = indexDatabase();
  try {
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

it('indexes title citations at the opening excerpt and retains distinct ranges at the same position', () => {
  const db = indexDatabase();
  try {
    db.exec("INSERT INTO documents VALUES ('calvin-commentary-on-romans','{}')");
    const content = 'Rom. 5:12: Therefore ' + 'text '.repeat(140);
    db.prepare('INSERT INTO document_sections(id,title,content) VALUES(1,?,?)')
      .run('Rom. 5:12, 12–14 and John 5:12 and Rom. 5:12', content);
    db.exec("INSERT INTO historical_section_identities VALUES ('calvin-commentary-on-romans','romans-5-12',1,1)");
    indexHistoricalPassages(db);
    const read = db.prepare(EXPLICIT_CITATIONS);
    expect(read.all(45, 5, 14, 14)).toMatchObject([{ ref: 'romans-5-12', printed: 'Rom. 5:12, 12–14', excerpt: content.slice(0, 500) }]);
    expect(read.all(45, 5, 12, 12)).toHaveLength(2);
    expect(read.all(43, 5, 12, 12)).toMatchObject([{ printed: 'John 5:12' }]);
  } finally { db.close(); }
});

it('dates Aquinas, maps every part, and preserves an irregular article whole', () => {
  const db = indexDatabase();
  try {
    db.exec("INSERT INTO historical_hierarchy_publications VALUES ('summa-theologiae','summa','active')");
    const body = 'Title 😀\nObjection 1: One\nObj. 2: Two\nOn the contrary, Three\nI answer that, John 5:12.\nReply Obj. 1: Four\nReply Obj. 2: Five';
    const parts = [['prima', 'I'], ['prima-secundae', 'I-II'], ['secunda-secundae', 'II-II'], ['tertia', 'III']];
    const variants = [body, body.replace('I answer that,', 'Unmarked answer,'), body.replace('Obj. 2:', 'Obj. 1:'),
      body.replace('Reply Obj. 2:', 'Reply Obj. 3:'), body.replace('Reply Obj. 1:', 'Reply Obj. [1]:')];
    const node = db.prepare("INSERT INTO historical_edition_hierarchy_nodes VALUES ('summa',?,?,?)");
    const addBody = db.prepare("INSERT INTO historical_edition_hierarchy_bodies VALUES ('summa',?,?)");
    let ordinal = 0;
    for (const [part] of parts) for (const [i, content] of variants.entries()) {
      const key = 'article:' + part + '.q023.a00' + (i + 1);
      node.run(key, key, ++ordinal);
      addBody.run(key, content);
    }
    indexHistoricalPassages(db);
    const read = db.prepare('SELECT ref,role,substr(content,start_character,characters) AS text FROM historical_passages JOIN historical_edition_hierarchy_bodies USING(hierarchy_id,body_key) WHERE group_ref=? ORDER BY ordinal');
    for (const [, part] of parts) for (const [i, content] of variants.entries()) {
      const ref = part + '.q23.a' + (i + 1);
      const rows = read.all(ref) as { ref: string; role: string; text: string }[];
      if (i === 0) {
        expect(rows.map(row => row.ref)).toEqual([ref, ...['objection1','objection2','sed_contra','respondeo','reply1','reply2'].map(suffix => ref + '.' + suffix)]);
        expect(rows.map(row => row.text).join('')).toEqual(content);
      } else expect(rows).toEqual([{ ref, role: 'source_section', text: content }]);
    }
    const hits = db.prepare(EXPLICIT_CITATIONS).all(43, 5, 12, 12) as HistoricalCitation[];
    expect(hits).toHaveLength(parts.length * variants.length);
    expect(hits.every(hit => hit.compositionStart === 1265 && hit.compositionEnd === 1274)).toBe(true);
  } finally { db.close(); }
});

it('reads Westminster paragraphs and Trent canons in context and retains their numeric source addresses', () => {
  const db = indexDatabase();
  try {
    const add = db.prepare('INSERT INTO document_sections(id,content,title) VALUES(?,?,?)');
    const identity = db.prepare('INSERT INTO historical_section_identities VALUES(?,?,?,?)');
    const doc = db.prepare("INSERT INTO documents VALUES(?,'{}')");
    let id = 0;
    for (const work of ['westminster-confession','council-of-trent']) {
      doc.run(work);
      const { sections } = JSON.parse(readFileSync('data/historical-documents/' + work + '.json', 'utf8'));
      for (const [i, section] of sections.entries()) {
        add.run(++id, section.content, section.title ?? '');
        identity.run(work, String(i+1), id, i+1);
      }
    }
    const { sections } = JSON.parse(readFileSync('data/historical-documents/council-of-trent.json', 'utf8'));
    indexHistoricalPassages(db, trentCanonRefs(sections));
    const read = (work: string, ref: string, radius = 0) => db.prepare(passageWindowSql(work, ref)).all(radius,radius,work,ref) as HistoricalPassage[];
    const wcf = 'westminster-confession', trent = 'council-of-trent';
    expect(read(wcf, '3.6', 1).map(p => p.ref)).toEqual(['3.5','3.6','3.7']);
    expect(read(wcf,'3.6')[0].text).toMatch(/^6\./);
    expect(read(wcf,'3')[0].text).toContain(read(wcf,'3.6')[0].text);
    expect(read(wcf,'9.1')[0].text).toContain('will of man');
    expect(read(wcf,'19.6')).toEqual([]); // duplicate paragraph number in this witness
    expect(read(trent,'VI.c9',1).map(p => p.ref)).toEqual(['VI.c8','VI.c9','VI.c10']);
    expect(read(trent,'VI.c9')[0].text).toBe(read(trent,'34')[0].text);
    expect(read(trent,'VII.baptism.c1')[0].text).toContain('baptism of John');
    expect(read(trent,'VII.c1')).toEqual([]);
  } finally { db.close(); }
});

it.each(['formula-of-concord', 'luther-bondage-of-the-will'])('indexes individual printed pages in a shared %s source section', work => {
  const db = indexDatabase();
  try {
    db.prepare('INSERT INTO documents VALUES (?,?)').run(work, '{}');
    db.prepare('INSERT INTO document_sections(id,content) VALUES(1,?)').run('[Printed page 3]\nFirst 😀.\n\n[Printed page 4]\nSecond.');
    db.prepare('INSERT INTO historical_section_identities VALUES(?,?,1,1)').run(work, 'pages-3-4');
    indexHistoricalPassages(db);
    const pages = db.prepare(PASSAGE_WINDOW).all(1, 1, work, 'page-4') as HistoricalPassage[];
    expect(pages.map(page => page.ref)).toEqual(['page-3', 'page-4']);
    expect(pages[1]).toMatchObject({ text: '[Printed page 4]\nSecond.', sourceUri: 'theologai://documents/' + work + '#section-pages-3-4' });
  } finally { db.close(); }
});
