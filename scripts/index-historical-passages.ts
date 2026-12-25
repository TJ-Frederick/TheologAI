import type Database from 'better-sqlite3';
import { BIBLE_BOOKS } from '../src/kernel/books.js';
import { parseReference } from '../src/kernel/reference.js';
import { buildLocalDocumentResourceUri } from '../src/kernel/documentResource.js';
import { buildHistoricalHierarchyResourceUri } from '../src/kernel/historicalHierarchyResource.js';
import { AQUINAS_ACTIVE_HIERARCHY_PUBLICATION_EXPECTED as aquinas } from './historical-hierarchy-publication.js';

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
    if (parts.length > 1 && /^\s*:/.test(content.slice(match.index! + printed.length))) {
      parts.pop();
      printed = printed.slice(0, printed.lastIndexOf(','));
    }
    // A range ending in another chapter number (John 3:16–4:2) is ambiguous here.
    if (parts.length === 1 && /[-–—]/.test(printed) && /^\s*:\s*\d/.test(content.slice(match.index! + printed.length))) continue;
    for (const verses of new Set(parts)) {
      try {
        const parsed = parseReference(book + ' ' + chapter + ':' + verses.replace(/[–—]/g, '-').replace(/\s/g, ''));
        yield { book: parsed.book.number, chapter, first: parsed.startVerse!, last: parsed.endVerse ?? parsed.startVerse!,
          printed, position };
      } catch { /* Ambiguous or out-of-bounds references stay unindexed. */ }
    }
  }
}

// These blocks are in source order. Several decrees restart at canon I;
// the last four sessions in this transcription restart their session numbering too.
const trentCanonBlocks = [
  [26, 33, 'VI'], [65, 13, 'VII.sacraments'], [78, 14, 'VII.baptism'], [92, 3, 'VII.confirmation'],
  [122, 11, 'XIII'], [150, 15, 'XIV.penance'], [165, 4, 'XIV.unction'],
  [189, 4, 'XXI'], [211, 9, 'XXII'], [236, 8, 'XXIII'], [262, 12, 'XXIV'],
] as const;

export function trentCanonRefs(sections: { type?: string; canon?: string }[]): Map<number, string> {
  const refs = new Map<number, string>();
  for (const [first, count, group] of trentCanonBlocks) {
    for (let i = 0; i < count; i++) {
      const section = sections[first + i - 1];
      if (section?.type !== 'canon' || section.canon?.toLowerCase() !== romanChapters[i]) {
        throw new Error('Trent canon numbering changed at source section ' + (first + i));
      }
      refs.set(first + i, group + '.c' + (i + 1));
    }
  }
  return refs;
}

interface Source {
  sequence: number; work: string; sourceKey: string; content: string; title: string | null; sectionId: number | null;
  hierarchyId: string | null; bodyKey: string | null; compositionStart: number | null; compositionEnd: number | null;
}
interface Boundary { start: number; ref: string; role: string; group: string }

function boundaries(row: Source, trent: ReadonlyMap<number, string>): Boundary[] {
  const { work, sourceKey, content } = row;
  const whole = [{ start: 0, ref: sourceKey, role: 'source_section', group: sourceKey }];
  if (work === 'formula-of-concord' || work === 'luther-bondage-of-the-will') {
    const range = /^pages-(\d+)-(\d+)$/.exec(sourceKey);
    const markers = [...content.matchAll(/^\[Printed page (\d+)\]\n/gm)];
    if (!range || markers[0]?.index !== 0 || markers.length !== Number(range[2]) - Number(range[1]) + 1 ||
        markers.some((marker, i) => Number(marker[1]) !== Number(range[1]) + i)) {
      throw new Error('Printed page range disagrees with the source section ' + sourceKey);
    }
    return markers.map(marker => ({ start: marker.index!, ref: 'page-' + marker[1], role: 'source_section', group: sourceKey }));
  }
  if (work === 'council-of-trent') {
    const ref = trent.get(row.sequence);
    return ref ? [{ start: 0, ref, group: ref.slice(0, ref.lastIndexOf('.c')), role: 'canon' }] : whole;
  }
  if (work === 'westminster-confession') {
    // The local ninth section is the additional chapter on the Holy Spirit.
    // Free Will resumes the traditional sequence at IX.
    if (row.sequence === 9) return whole;
    const group = String(row.sequence > 9 ? row.sequence - 1 : row.sequence);
    const markers = [...content.matchAll(/(?<!\S)(\d+)\.(?=\s|[A-Z])/g)];
    if (!markers.length || markers[0]!.index !== 0 ||
        markers.some((marker, i) => Number(marker[1]) !== i + 1)) return whole;
    return markers.map(marker => ({ start: marker.index!, ref: group + '.' + marker[1], group, role: 'paragraph' }));
  }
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
  if (work === aquinas.publicSlug) {
    const article = /^article:(prima|prima-secundae|secunda-secundae|tertia)\.q(\d+)\.a(\d+)$/.exec(sourceKey);
    if (!article) return whole;
    const parts: Record<string, string> = { prima: 'I', 'prima-secundae': 'I-II', 'secunda-secundae': 'II-II', tertia: 'III' };
    const group = parts[article[1]!] + '.q' + Number(article[2]) + '.a' + Number(article[3]);
    const fallback = [{ start: 0, ref: group, role: 'source_section', group }];
    const cuts = [{ start: 0, ref: group, role: 'heading', group }];
    let objections = 0, replies = 0;
    for (const marker of content.matchAll(/^[ \t]*(?:Objection\b|Obj\.|On the contrary\b|I answer\b|Reply\b).*$/gim)) {
      const line = marker[0].trimStart();
      const numbered = /^(Objection|Obj\.|Reply Obj\.) (\d+):/.exec(line);
      const previous = cuts.at(-1)!.role;
      let role: string, suffix = '';
      if (numbered && numbered[1] !== 'Reply Obj.' && (previous === 'heading' || previous === 'objection')) {
        role = 'objection';
        suffix = String(++objections);
      } else if (line.startsWith('On the contrary,') && previous === 'objection') {
        role = 'sed_contra';
      } else if (line.startsWith('I answer that,') && previous === 'sed_contra') {
        role = 'respondeo';
      } else if (numbered?.[1] === 'Reply Obj.' && (previous === 'respondeo' || previous === 'reply')) {
        role = 'reply';
        suffix = String(++replies);
      } else return fallback;
      if (!marker.index || (numbered && numbered[2] !== suffix)) return fallback;
      cuts.push({ start: marker.index, role, group, ref: group + '.' + role + suffix });
    }
    return objections > 0 && replies === objections ? cuts : fallback;
  }
  return whole;
}

export function indexHistoricalPassages(
  db: Database.Database, trent: ReadonlyMap<number, string> = new Map(), appendedWorks: ReadonlySet<string> = new Set(),
) {
  const sources = db.prepare<[string, number, string, number], Source>(`SELECT d.id AS work, i.section_key AS sourceKey, ds.content, ds.title, ds.id AS sectionId,
      NULL AS hierarchyId, NULL AS bodyKey, json_extract(d.metadata, '$.catalog.composition.startYear') AS compositionStart,
      json_extract(d.metadata, '$.catalog.composition.endYear') AS compositionEnd, i.source_ordinal AS sequence
      FROM documents d JOIN historical_section_identities i ON i.document_id=d.id JOIN document_sections ds ON ds.id=i.document_section_id
    UNION ALL SELECT p.public_slug, n.node_key, b.content, NULL, NULL, b.hierarchy_id, b.body_key,
      CASE WHEN p.public_slug=? THEN ? END, CASE WHEN p.public_slug=? THEN ? END, n.flat_ordinal
      FROM historical_hierarchy_publications p JOIN historical_edition_hierarchy_nodes n ON p.hierarchy_id=n.hierarchy_id
      JOIN historical_edition_hierarchy_bodies b ON b.hierarchy_id=n.hierarchy_id AND b.body_key=n.body_key
      WHERE p.activation_state='active' ORDER BY work, sequence`)
    .all(aquinas.publicSlug, aquinas.composition.startYear, aquinas.publicSlug, aquinas.composition.endYear);
  // Stable partition keeps existing passage IDs and citation foreign keys unchanged.
  if (appendedWorks.size) sources.sort((a, b) => Number(appendedWorks.has(a.work)) - Number(appendedWorks.has(b.work)));
  const insert = db.prepare('INSERT INTO historical_passages(work,ref,group_ref,role,ordinal,source_uri,section_id,hierarchy_id,body_key,start_character,characters,composition_start,composition_end) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const cite = db.prepare('INSERT INTO historical_scripture_citations VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING');
  db.transaction(() => {
    let previousWork = '', ordinal = 0;
    for (const row of sources) {
      if (row.work !== previousWork) { previousWork = row.work; ordinal = 0; }
      const cuts = boundaries(row, trent);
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
        if (i === 0 && row.title) {
          for (const ref of explicitScriptureCitations(row.title)) cite.run(id, 0, ref.book, ref.chapter, ref.first, ref.last, ref.printed);
        }
        for (const ref of explicitScriptureCitations(body)) cite.run(id, ref.position, ref.book, ref.chapter, ref.first, ref.last, ref.printed);
      }
    }
  })();
}
