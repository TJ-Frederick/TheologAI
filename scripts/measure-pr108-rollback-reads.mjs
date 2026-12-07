// Replay the hosted comparison on a disposable Workerd copy of the rebuilt PR108 database.
import { copyFile, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { Miniflare, Log, LogLevel } from 'miniflare';
import { CATALOG_SQL, PROVIDER_CATALOG } from './corpus-source-proof.ts';
import { meteredReader, verifyRollbackReadiness } from './pr108-rollback-readiness.mjs';

const root = resolve(process.argv[2]);
const reference = resolve(process.argv[3]);
const state = await mkdtemp(join(tmpdir(), 'pr108-read-measurement-'));
const options = {
  d1Databases: { DB: 'f170d389-e0f4-496f-8783-b3264c546bef' }, d1Persist: state,
  modules: true, script: '', cf: false, compatibilityDate: '2026-01-01', log: new Log(LogLevel.NONE),
};

try {
  const initialize = new Miniflare(options);
  try {
    const db = await initialize.getD1Database('DB');
    await db.prepare('CREATE TABLE placeholder (id INTEGER)').run();
  } finally { await initialize.dispose(); }
  const files = (await readdir(state, { recursive: true })).filter(f => f.endsWith('.sqlite') && !f.endsWith('/metadata.sqlite'));
  if (files.length !== 1) throw new Error('Unexpected local D1 backing files');
  const backing = join(state, files[0]);
  await rm(backing + '-wal', { force: true });
  await rm(backing + '-shm', { force: true });
  await copyFile(reference, backing);
  const fixture = new Database(backing);
  try {
    // The pinned D1 exporter writes sections in primary-key order but builds
    // the independent FTS table in source order. The local build aligns both.
    fixture.exec(`
      CREATE TEMP TABLE ordered_sections AS
        SELECT * FROM historical_edition_sections ORDER BY edition_id, section_key;
      DELETE FROM historical_edition_sections;
      INSERT INTO historical_edition_sections SELECT * FROM ordered_sections ORDER BY rowid;
      DELETE FROM historical_edition_sections_fts;
      INSERT INTO historical_edition_sections_fts(edition_id, section_key, heading, content)
        SELECT edition_id, section_key, heading, content FROM historical_edition_sections
        ORDER BY edition_id, source_ordinal;
    `);
    const manifest = JSON.parse(await readFile(join(root, 'data/data-manifest.json'), 'utf8'));
    for (const entry of PROVIDER_CATALOG) fixture.exec(entry.sql);
    const insert = fixture.prepare('INSERT INTO d1_migrations(name) VALUES(?)');
    for (const migration of manifest.materializations.d1.migrations) insert.run(basename(migration.path));
  } finally { fixture.close(); }

  const runtime = new Miniflare(options);
  const source = new Database(reference, { fileMustExist: true });
  try {
    const db = await runtime.getD1Database('DB');
    const day = new Date().toISOString().slice(0, 10);
    const { read, meter } = meteredReader(day + '/3650000', sql => db.prepare(sql).all());
    const report = await verifyRollbackReadiness(root, source, async query => {
      const rows = await read(query);
      // Workerd can create this private storage table after the initial catalog read.
      if (query.sql !== CATALOG_SQL) return rows;
      return rows.filter(row => !(row.name === '_cf_METADATA' &&
        row.sql === 'CREATE TABLE _cf_METADATA (\n        key INTEGER PRIMARY KEY,\n        value BLOB\n      )'));
    });
    console.log(JSON.stringify({ ...report, ...meter }));
  } finally {
    source.close();
    await runtime.dispose();
  }
} finally { await rm(state, { recursive: true, force: true }); }
