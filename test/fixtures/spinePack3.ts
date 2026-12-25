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
