import type Database from 'better-sqlite3';
import { BIBLE_BOOKS } from '../src/kernel/books.js';
import { parseReference } from '../src/kernel/reference.js';
import { buildLocalDocumentResourceUri } from '../src/kernel/documentResource.js';
import { buildHistoricalHierarchyResourceUri } from '../src/kernel/historicalHierarchyResource.js';

const names = new Map<string, string>();
for (const book of BIBLE_BOOKS) {
  for (const alias of [book.name, book.abbreviation, ...book.aliases]) names.set(alias.toLowerCase(), book.name);
}
for (const [alias, book] of [['ephes', 'Ephesians'], ['philip', 'Philippians'], ['jo', 'John']]) names.set(alias, book);
const aliases = [...names.keys()].sort((a, b) => b.length - a.length)
  .map(name => name.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('|');
const citation = new RegExp(
  '\\b(' + aliases + ')\\.?\\s+(\\d{1,3}|[ivxlcdm]+)\\s*[:.]\\s*' +
  '(\\d{1,3}(?:\\s*[-–—]\\s*\\d{1,3})?(?:,\\s*\\d{1,3}(?:\\s*[-–—]\\s*\\d{1,3})?)*)(?!\\d)', 'giu',
);
const romanChapters = Array.from({ length: 150 }, (_, index) => {
  let value = index + 1;
  let label = '';
  for (const [number, symbol] of [[100,'c'],[90,'xc'],[50,'l'],[40,'xl'],[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']] as const) {
    while (value >= number) { label += symbol; value -= number; }
  }
  return label;
});

export function* explicitScriptureCitations(content: string) {
  let previousIndex = 0, position = 0;
  for (const match of content.matchAll(citation)) {
    position += Array.from(content.slice(previousIndex, match.index)).length;
    previousIndex = match.index!;
    const book = names.get(match[1]!.toLowerCase())!;
    const chapter = Number(match[2]) || romanChapters.indexOf(match[2]!.toLowerCase()) + 1;
    const parts = match[3]!.split(/,\s*/);
    // A trailing colon begins another chapter. Its number is not a verse of
    // the first chapter (John 3:16, 4:2). Leave cross-chapter spans unindexed.
    let printed = match[0];
    if (/^\s*:/.test(content.slice(match.index! + printed.length))) {
      parts.pop();
      printed = printed.slice(0, printed.lastIndexOf(','));
    }
    for (const verses of new Set(parts)) {
      try {
        const parsed = parseReference(book + ' ' + chapter + ':' + verses.replace(/[–—]/g, '-').replace(/\s/g, ''));
        yield { book: parsed.book.number, chapter, first: parsed.startVerse!, last: parsed.endVerse ?? parsed.startVerse!,
          printed, position };
      } catch { /* Ambiguous or out-of-bounds references stay unindexed. */ }
    }
  }
}

interface Source {
  work: string; sourceKey: string; content: string; sectionId: number | null;
  hierarchyId: string | null; bodyKey: string | null; compositionStart: number | null; compositionEnd: number | null;
}
interface Boundary { start: number; ref: string; role: string; group: string }

function boundaries(row: Source): Boundary[] {
  const { work, sourceKey, content } = row;
  const whole = [{ start: 0, ref: sourceKey, role: 'source_section', group: sourceKey }];
  if (work === 'calvin-institutes') {
    const [, book, chapter, part] = /^book-(\d+)-chapter-(\d+)(?:-part-(\d+))?$/.exec(sourceKey) ?? [];
    if (!book || !chapter) return whole;
    const group = Number(book) + '.' + Number(chapter);
    const markers = [...content.matchAll(/^[ \t]*(\d+)\.[ \t\n]+/gm)];
    // This edition repeats the outline before the body. Four oversized chapters
    // continue in a second source section. III.22 lacks the second body marker.
    const first = part === '02' ? 0 : markers.map(match => match[1]).lastIndexOf('1');
    const body = markers.slice(first);
    if (first < 0 || !body.length || body.some((match, i) => Number(match[1]) !== Number(body[0]![1]) + i)) return whole;
    const cuts = body.map(match => ({ start: match.index!, ref: group + '.' + match[1], role: 'body', group }));
    if (cuts[0]!.start > 0) cuts.unshift({ start: 0, ref: group + '.outline', role: 'outline', group });
    return cuts;
  }
  // Review one complete article before extending role assignment to variants in other articles.
  if (work === 'summa-theologiae' && sourceKey === 'article:prima.q002.a003') {
    const group = 'I.q2.a3';
    const cuts = [{ start: 0, ref: group, role: 'heading', group }];
    for (const match of content.matchAll(/^(?:Objection (\d+):|Obj\. (\d+):|On the contrary,|I answer that,|Reply Obj\. (\d+):)/gm)) {
      const role = match[3] ? 'reply' : match[1] || match[2] ? 'objection' : match[0].startsWith('I answer') ? 'respondeo' : 'sed_contra';
      cuts.push({ start: match.index!, role, group, ref: group + '.' + role + (match[3] ?? match[2] ?? match[1] ?? '') });
    }
    if (cuts.map(cut => cut.ref.slice(group.length)).join() !== ',.objection1,.objection2,.sed_contra,.respondeo,.reply1,.reply2') {
      throw new Error('The reviewed Aquinas article markers changed');
    }
    return cuts;
  }
  return whole;
}

export function indexHistoricalPassages(db: Database.Database) {
  const sources = db.prepare<[], Source>(`SELECT d.id AS work, i.section_key AS sourceKey, ds.content, ds.id AS sectionId,
      NULL AS hierarchyId, NULL AS bodyKey, json_extract(d.metadata, '$.catalog.composition.startYear') AS compositionStart,
      json_extract(d.metadata, '$.catalog.composition.endYear') AS compositionEnd, i.source_ordinal AS sequence
      FROM documents d JOIN historical_section_identities i ON i.document_id=d.id JOIN document_sections ds ON ds.id=i.document_section_id
    UNION ALL SELECT p.public_slug, n.node_key, b.content, NULL, b.hierarchy_id, b.body_key, NULL, NULL, n.flat_ordinal
      FROM historical_hierarchy_publications p JOIN historical_edition_hierarchy_nodes n ON p.hierarchy_id=n.hierarchy_id
      JOIN historical_edition_hierarchy_bodies b ON b.hierarchy_id=n.hierarchy_id AND b.body_key=n.body_key
      WHERE p.activation_state='active' ORDER BY work, sequence`).all();
  const insert = db.prepare('INSERT INTO historical_passages(work,ref,group_ref,role,ordinal,source_uri,section_id,hierarchy_id,body_key,start_character,characters,composition_start,composition_end) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const cite = db.prepare('INSERT INTO historical_scripture_citations VALUES(?,?,?,?,?,?,?)');
  db.transaction(() => {
    let previousWork = '', ordinal = 0;
    for (const row of sources) {
      if (row.work !== previousWork) { previousWork = row.work; ordinal = 0; }
      const cuts = boundaries(row);
      let startCharacter = 1;
      const uri = row.sectionId !== null ? buildLocalDocumentResourceUri(row.work, row.sourceKey) : buildHistoricalHierarchyResourceUri(row.work, row.sourceKey);
      if (!uri) throw new Error('Invalid historical source locator: ' + row.sourceKey);
      for (const [i, cut] of cuts.entries()) {
        const body = row.content.slice(cut.start, cuts[i + 1]?.start);
        if (!body.length) continue;
        const length = Array.from(body).length;
        const id = insert.run(row.work, cut.ref, cut.group, cut.role, ++ordinal, uri, row.sectionId, row.hierarchyId, row.bodyKey,
          startCharacter, length, row.compositionStart, row.compositionEnd).lastInsertRowid;
        startCharacter += length;
        for (const ref of explicitScriptureCitations(body)) cite.run(id, ref.position, ref.book, ref.chapter, ref.first, ref.last, ref.printed);
      }
    }
  })();
}
