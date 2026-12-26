import { expect } from 'vitest';

export const spinePack3 = [
  ['boethius-consolation-of-philosophy', 'book-1-song-1', 'studious numbers'],
  ['edwards-divine-light', 'doctrine', 'immediately imparted to the soul'],
  ['edwards-sinners', 'text', 'wicked unbelieving Israelites'],
  ['luther-large-catechism', 'petition-1', 'expressed in good German'],
] as const;

export async function checkSpineSearch(
  [work, key, text]: typeof spinePack3[number],
  call: (name: string, args: Record<string, unknown>) => Promise<{ content?: unknown[] } | undefined>,
) {
  const uri = 'theologai://documents/' + work + '#section-' + key;
  const classic = await call('classic_text_lookup', { query: text });
  expect(classic?.content).toContainEqual(expect.objectContaining({ type: 'resource_link', uri }));
  const search = await call('primary_source_search', { queries: [{ id: 'scope', work, text, match: 'phrase' }] });
  const link = search?.content?.[1] as { uri: string };
  expect(link).toMatchObject({ type: 'resource_link', uri });
  const ref = link.uri.split('#section-')[1];
  const exact = await call('classic_text_lookup', { work, ref });
  expect(exact).toMatchObject({ structuredContent: { passage: { passages: [
    expect.objectContaining({ work, ref: key, text: expect.stringContaining(text), sourceUri: uri }),
  ] } } });
  return link.uri;
}

// Exercise the same boundary, scoping and revision checks through SQLite and Workerd.
export async function checkPassageWindows(
  write: (sql: string, ...args: (string | number)[]) => Promise<void>,
  read: (args: Record<string, unknown>) => Promise<unknown>,
) {
  const scripture = 'Romans 5:12';
  await write("INSERT OR IGNORE INTO theologai_metadata VALUES ('corpus_manifest_sha256', ?)", 'b'.repeat(64));
  const identities = [['invented-lamp', 'A Lamp', 'Mira'], ['invented-book', 'A Book', 'Sol']] as const;
  const body = 'a'.repeat(8191) + '🕯😀' + 'b'.repeat(8191);
  let previousRevision: string | undefined;
  for (const [index, [work, title, author]] of identities.entries()) {
    const id = index + 720;
    const content = body + (index ? '!' : '');
    const catalog = {
      creators: [{ name: author, role: 'author' }], composition: { label: 'Period', startYear: 1100, endYear: 1120 },
      lookupAliases: [], metadataStatus: 'reviewed', metadataProvenanceIds: ['hist-meta-lamp'],
    };
    await write("INSERT INTO documents VALUES (?, ?, 'historical_work', NULL, ?)", work, title, JSON.stringify({ catalog }));
    await write("INSERT INTO document_sections VALUES (?, ?, 'page', 'Page', ?, '[]')", id, work, 'prefix' + content + 'suffix');
    await write(`INSERT INTO historical_passages
      (id,work,ref,group_ref,role,ordinal,source_uri,section_id,start_character,characters,composition_start)
      VALUES (?,?,'page','page','source_section',1,?,?,7,?,?)`,
      id, work, 'theologai://documents/' + work + '#section-page', id, 16384 + index, 1100 + index);
    await write(`WITH RECURSIVE nums(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM nums WHERE n < ?)
      INSERT INTO historical_scripture_citations SELECT ?,n,45,5,12,12,'Rom. v. 12 '||n FROM nums`, index ? 1 : 51, id);

    const query = { work, ref: 'page', contextWindow: 1 };
    let text = '', revision: string | undefined, offset = 0;
    for (let i = 0; i < (index ? 3 : 2); i++) {
      const result = await read({ ...query, offset, ...(revision ? { revision } : {}) });
      const [row] = (result as { structuredContent: { passage: { passages: {
        offset: number; endOffset: number; nextOffset?: number; revision: string; text: string;
      }[] } } }).structuredContent.passage.passages;
      const end = Math.min(offset + 8192, 16384 + index);
      expect(row).toMatchObject({ work, offset, endOffset: end, characters: 16384 + index, revision: revision ?? expect.any(String) });
      expect(row!.nextOffset).toBe(end === 16384 + index ? undefined : end);
      text += row!.text;
      revision = row!.revision;
      offset = end;
    }
    expect(text).toBe(content);
    for (const bad of [{ offset: 8192 }, { offset, revision }, { offset: 8192, revision: '0'.repeat(64) }]) {
      expect(await read({ ...query, ...bad })).toMatchObject({ isError: true });
    }
    if (previousRevision) expect(await read({ ...query, offset: 8192, revision: previousRevision })).toMatchObject({ isError: true });
    previousRevision = revision;
    expect(await read({ scripture, author, work: title, startYear: 1120, endYear: 1200 })).toMatchObject({
      structuredContent: { catena: { hits: expect.arrayContaining([expect.objectContaining({ work })]), more: !index } },
    });
    expect(await read({ scripture, author, startYear: 1121 })).toMatchObject({ structuredContent: { catena: { hits: [] } } });
  }
  const continuation = { work: 'invented-book', ref: 'page', offset: 8192, revision: previousRevision };
  await write("UPDATE theologai_metadata SET value=? WHERE key='corpus_manifest_sha256'", 'c'.repeat(64));
  expect(await read(continuation)).toMatchObject({ isError: true });
  expect(await read({ scripture })).toMatchObject({ structuredContent: { catena: { more: true } } });
  expect(await read({ scripture, author: 'Sol' })).toMatchObject({ structuredContent: { catena: { hits: [{ work: 'invented-book' }] } } });
  expect(await read({ scripture, author: 'Mira', work: 'invented-book' })).toMatchObject({ structuredContent: { catena: { hits: [] } } });
  expect(await read({ scripture, startYear: 1130, endYear: 1110 })).toMatchObject({ isError: true });
}
