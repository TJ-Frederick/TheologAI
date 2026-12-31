import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { checkReleaseMarkers } from '../../../scripts/check-release-markers.js';
import { computeD1CorpusIdentity } from '../../../scripts/d1-corpus-identity.js';

const manifest = JSON.parse(readFileSync('data/data-manifest.json', 'utf8'));
const id = '12345678-1234-4321-8345-123456789abc';
const schema = { key: 'schema_version', value: manifest.schemaVersion };
const corpus = { key: 'corpus_manifest_sha256', value: computeD1CorpusIdentity(manifest) };
const reply = (results: unknown) => ({ success: true, result: [{ success: true, results }] });

it('checks both markers in one read regardless of row order', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(reply([corpus, schema])));
  await checkReleaseMarkers(id, 'account', 'token', request);
  expect(request).toHaveBeenCalledTimes(1);
  const [url, init] = request.mock.calls[0]!;
  expect(url).toBe(`https://api.cloudflare.com/client/v4/accounts/account/d1/database/${id}/query`);
  expect(JSON.parse(String(init?.body)).sql).toMatch(/^SELECT key, value FROM theologai_metadata WHERE key IN \('schema_version','corpus_manifest_sha256'\)$/);
});

it.each([
  ['wrong schema', reply([{ ...schema, value: 'old' }, corpus])],
  ['wrong corpus', reply([schema, { ...corpus, value: 'old' }])],
  ['duplicate marker', reply([schema, schema])],
  ['null row', reply([null, corpus])],
  ['missing result', { success: true }],
  ['failed query', { success: true, result: [{ success: false, results: [schema, corpus] }] }],
  ['failed request', { ...reply([schema, corpus]), success: false }],
  ['null response', null],
])('refuses %s without retrying', async (_, body) => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body));
  await expect(checkReleaseMarkers(id, 'account', 'token', request)).rejects.toThrow('Shared D1 does not match');
  expect(request).toHaveBeenCalledTimes(1);
});
