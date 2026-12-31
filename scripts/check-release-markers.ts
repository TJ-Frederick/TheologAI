import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { computeD1CorpusIdentity, type DataManifest } from './d1-corpus-identity.js';

export async function checkReleaseMarkers(id: string, account: string, token: string, request = fetch) {
  if (!account || !token || !/^[a-f0-9-]{36}$/.test(id)) throw Error('Missing D1 configuration');
  const manifest: DataManifest = JSON.parse(readFileSync('data/data-manifest.json', 'utf8'));
  const sql = "SELECT key, value FROM theologai_metadata WHERE key IN ('schema_version','corpus_manifest_sha256')";
  const response = await request(`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${id}/query`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30_000),
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ sql }),
  });
  if (!response.ok) throw Error(`D1 marker query failed (HTTP ${response.status})`);
  const body = await response.json().catch(() => null) as {
    success: boolean; result: {success: boolean; results: {key: string; value: string}[]}[];
  } | null;
  const result = body?.result?.[0];
  const rows = result?.results;
  if (body?.success !== true || !Array.isArray(body.result) || body.result.length !== 1 ||
      result?.success !== true || !Array.isArray(rows) || rows.length !== 2 ||
      !rows.some(r => r?.key === 'schema_version' && r.value === manifest.schemaVersion) ||
      !rows.some(r => r?.key === 'corpus_manifest_sha256' && r.value === computeD1CorpusIdentity(manifest))) {
    throw Error('Shared D1 does not match data/data-manifest.json');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = JSON.parse(readFileSync(process.argv[2]!, 'utf8'));
  await checkReleaseMarkers(config.d1_databases[0].database_id,
    process.env.CLOUDFLARE_ACCOUNT_ID ?? '', process.env.CLOUDFLARE_API_TOKEN ?? '');
}
