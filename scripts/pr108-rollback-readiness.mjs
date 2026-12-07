/** Read-only rehearsal of the fixed PR108 corpus. Run with node --import tsx. */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import Database from 'better-sqlite3';
import policy from '../.github/scripts/corpus-policy.cjs';
import {
  buildVerifiedCorpusSource, CATALOG_SQL, comparableSchema, compareCanonicalTable, LEDGER_SQL, PROVIDER_CATALOG,
} from './corpus-source-proof.ts';
import { readBoundedResponseText } from '../src/adapters/shared/HttpClient.ts';

const SOURCE = '8da99fd0a161b90a4bd90ab29bde1abf796b3bf6';
const DATABASE = '53211f50-a893-4b4c-be1e-bc625a595dc7';
const PRIMARY_SHA = '17e485fa5c6f3a755ad37976187a98a055f50a68e35c72d317ea828e70c7e946';
const sha = text => createHash('sha256').update(text).digest('hex');

function check(value, detail) {
  if (!value) throw new Error('PR108 rehearsal stopped: ' + detail);
}

// PR108 seeds the standalone FTS table in a different order from its sections.
// Index just the keys once per statement, then fetch each matching FTS body.
function indexedFtsJoin(sql) {
  const keys = 'fts_keys AS MATERIALIZED (SELECT rowid, edition_id, section_key FROM historical_edition_sections_fts)';
  const lookup = alias => `(SELECT rowid FROM fts_keys WHERE edition_id = ${alias}.edition_id AND section_key = ${alias}.section_key)`;
  if (sql.includes('WHERE f.edition_id = s.edition_id')) {
    return sql.replace(/^WITH /, `WITH ${keys}, `)
      .replace('WHERE f.edition_id', `WHERE f.rowid = ${lookup('s')} AND f.edition_id`);
  }
  if (sql.includes('ON edition_fts.edition_id = edition.edition_id')) {
    return `WITH ${keys} ` + sql.replace('ON edition_fts.edition_id',
      `ON edition_fts.rowid = ${lookup('edition')} AND edition_fts.edition_id`);
  }
  return sql;
}

export function meteredReader(allowance, execute, now = () => new Date()) {
  const [day, amount] = String(allowance).split('/');
  const limit = Number(amount);
  check(allowance === day + '/' + limit && now().toISOString().slice(0, 10) === day &&
    Number.isSafeInteger(limit) && limit >= 3_650_000 && limit <= policy.hardReadCap, 'invalid UTC-day read allowance');
  const meter = { day, limit, rowsRead: 0, requests: 0, unmeteredRequests: 0 };
  let halted = false;
  async function read({ sql, label, readCeiling, writeCeiling }) {
    check(!halted, 'a previous query failed or is still running');
    halted = true;
    check(now().toISOString().slice(0, 10) === day && writeCeiling === 0 &&
      Number.isSafeInteger(readCeiling) && readCeiling > 0 &&
      meter.rowsRead + readCeiling <= limit, 'insufficient reserved reads for ' + label);
    meter.requests++;
    meter.unmeteredRequests++;
    const result = await execute(sql);
    const meta = result?.meta;
    if (Number.isSafeInteger(meta?.rows_read) && meta.rows_read >= 0) {
      meter.rowsRead += meta.rows_read;
      meter.unmeteredRequests--;
    }
    check(result?.success === true && Array.isArray(result.results) && meta?.rows_written === 0 && (meta.changes ?? 0) === 0 &&
      Number.isSafeInteger(meta.rows_read) && meta.rows_read >= 0 && meta.rows_read <= readCeiling &&
      (meta.total_attempts === undefined || meta.total_attempts === 1), 'unexpected D1 result or cost for ' + label);
    halted = false;
    return result.results;
  }
  return { read, meter };
}

export async function verifyRollbackReadiness(root, source, read) {
  const load = name => import(pathToFileURL(join(root, 'scripts', name + '.ts')).href);
  const { parseDataManifest, verifyD1Migrations } = await load('d1-corpus-identity');
  const historical = await load('check-remote-d1-readiness');
  const manifest = parseDataManifest(readFileSync(join(root, 'data/data-manifest.json')));
  const expected = buildVerifiedCorpusSource(source, manifest, verifyD1Migrations(root, manifest));
  const primary = historical.buildD1ReadinessSql(manifest.expectedCounts);
  check(sha(primary + '\n') === PRIMARY_SHA, 'historical readiness SQL changed');
  const authority = [];
  historical.runRemoteD1ReadinessCheck({ database: 'LOCAL_REFERENCE_ONLY' }, (_file, args) => {
    const sql = args[args.indexOf('--command') + 1];
    const rows = source.prepare(sql).all();
    if (sql === primary) check(isDeepStrictEqual(rows, [{ readiness: 'ready' }]), 'historical source failed readiness');
    else {
      check(/^\s*SELECT\b/i.test(sql), 'unexpected local authority statement');
      authority.push(sql);
    }
    return JSON.stringify([{ success: true, results: rows }]);
  });
  check(authority.length === 182, 'incomplete historical authority inventory');

  const query = (label, sql, readCeiling) => read({ label, sql, readCeiling, writeCeiling: 0 });
  const catalog = await query('catalog', CATALOG_SQL, 4096);
  const isProvider = row => PROVIDER_CATALOG.some(provider => provider.name === row.name);
  check(isDeepStrictEqual(catalog.filter(isProvider), PROVIDER_CATALOG), 'unexpected provider schema');
  const applicationCatalog = catalog.filter(row => !isProvider(row));
  check(isDeepStrictEqual(comparableSchema(applicationCatalog), comparableSchema(expected.catalog)), 'schema mismatch');
  const ledger = await query('ledger', LEDGER_SQL, 1024);
  check(isDeepStrictEqual(ledger.map(row => row.name), expected.migrationNames) &&
    ledger.every((row, index) => row.id === index + 1 && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(row.applied_at)), 'migration history mismatch');
  const identity = 'SELECT key,value FROM theologai_metadata ORDER BY key LIMIT 32';
  check(isDeepStrictEqual(await query('identity', identity, 128), source.prepare(identity).all()), 'wrong corpus');
  check(isDeepStrictEqual(await query('physical', 'PRAGMA quick_check', expected.quickCheckReadCeiling),
    [{ quick_check: 'ok' }]), 'physical integrity failure');

  // Exact schema and every canonical cell also prove the local foreign-key
  // check and all historical relational predicates for the hosted contents.
  for (const table of expected.tables) {
    await compareCanonicalTable(source, table, expected.digests[table], read);
  }

  // Read the virtual tables through their D1 interfaces as the historical
  // verifier does. Keep the dedicated rehearsal credential read-only.
  const ids = [...primary.matchAll(/^\('([a-z0-9._:-]+)', \(/gm)].map(match => match[1]);
  const fts = ids.filter(id => id.includes('fts'));
  check(ids.length === 186 && fts.length === 21, 'historical FTS inventory changed');
  for (const name of fts) {
    const sql = historical.buildD1ReadinessDiagnosticSql(manifest.expectedCounts, undefined, undefined, [name]);
    check((await query(name, indexedFtsJoin(sql), 100_000)).length === 0, 'failed ' + name);
  }
  for (const sql of authority) {
    const actual = await query('historical authority', indexedFtsJoin(sql), 50_000);
    check(isDeepStrictEqual(actual, source.prepare(sql).all()), 'historical authority page mismatch');
  }
  check(isDeepStrictEqual(await query('closing catalog', CATALOG_SQL, 4096), catalog), 'schema changed');
  check(isDeepStrictEqual(await query('closing ledger', LEDGER_SQL, 1024), ledger), 'migration history changed');
  return { historicalChecks: ids.length, tables: expected.tables.length, authorityPages: authority.length };
}

async function main() {
  const root = resolve('pr108-source');
  check(execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() === SOURCE, 'source commit');
  check(process.env.CLOUDFLARE_ACCOUNT_ID === policy.account && process.env.CLOUDFLARE_READ_ONLY_API_TOKEN, 'account or credential');
  const url = 'https://api.cloudflare.com/client/v4/accounts/' + policy.account + '/d1/database/' + DATABASE + '/query';
  let lastDispatch = 0;
  const { read, meter } = meteredReader(process.env.PR108_READ_ALLOWANCE, async sql => {
    await sleep(Math.max(0, lastDispatch + 500 - Date.now()));
    lastDispatch = Date.now();
    check(new Date(lastDispatch).toISOString().slice(0, 10) === meter.day, 'UTC window expired');
    const response = await fetch(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30_000),
      headers: { authorization: 'Bearer ' + process.env.CLOUDFLARE_READ_ONLY_API_TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify({ sql }),
    });
    check(response.ok, 'D1 HTTP ' + response.status);
    const body = JSON.parse(await readBoundedResponseText(response, 2_000_000, 'PR108 D1'));
    check(body.success === true && body.errors?.length === 0 && body.result?.length === 1, 'D1 envelope');
    check(body.result[0]?.meta?.served_by_primary === true && body.result[0]?.meta?.total_attempts === 1, 'D1 primary attempt');
    return body.result[0];
  });
  const db = new Database(process.argv[2], { fileMustExist: true });
  try {
    const report = await verifyRollbackReadiness(root, db, async query => {
      const rows = await read(query);
      // D1 throttled the first page immediately after the 1.68M-row quick_check.
      if (query.label === 'physical' && rows.length === 1 && rows[0]?.quick_check === 'ok') {
        await sleep(300_000);
      }
      return rows;
    });
    console.log(JSON.stringify({ ...report, ...meter }));
  } finally {
    console.error('D1 rehearsal meter: ' + JSON.stringify(meter));
    db.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
