import { readFileSync } from 'node:fs';
import { computeD1CorpusIdentity, type DataManifest } from './d1-corpus-identity.js';

const manifest: DataManifest = JSON.parse(readFileSync('data/data-manifest.json', 'utf8'));
const config = JSON.parse(readFileSync(process.argv[2]!, 'utf8'));
const id = config.d1_databases[0].database_id;
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
if (!account || !token || !/^[a-f0-9-]{36}$/.test(id)) throw Error('Missing D1 configuration');

const sql = "SELECT key, value FROM theologai_metadata WHERE key IN ('schema_version','corpus_manifest_sha256')";
const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${id}/query`, {
  method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30_000),
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({ sql }),
});
if (!response.ok) throw Error(`D1 marker query failed (HTTP ${response.status})`);
const body = await response.json() as {
  success: boolean; result: {success: boolean; results: {key: string; value: string}[]}[];
};
const rows = body.result?.[0]?.results;
if (!body.success || !body.result[0]?.success || rows?.length !== 2 ||
    !rows.some(r => r.key === 'schema_version' && r.value === manifest.schemaVersion) ||
    !rows.some(r => r.key === 'corpus_manifest_sha256' && r.value === computeD1CorpusIdentity(manifest))) {
  throw Error('Shared D1 does not match data/data-manifest.json');
}
