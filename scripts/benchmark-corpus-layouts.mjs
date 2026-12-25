// Node 22: node --import tsx scripts/benchmark-corpus-layouts.mjs [verified-local-build.db]
// Disposable evidence only. No hosted bindings, source updates, migrations or release artifacts.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { Miniflare } from 'miniflare';
import { computeD1CorpusIdentity, parseDataManifest } from './d1-corpus-identity.ts';
import { D1_CORPUS_CAPACITY_LIMIT_BYTES, measureDatabaseCapacity } from './release-corpus-capacity.ts';
import { corpus } from './macula-sidecar/model.ts';
import { EXPLICIT_CITATIONS, PASSAGE_WINDOW } from '../src/adapters/shared/historicalPassages.ts';

const tmp = mkdtempSync(join(tmpdir(), 'corpus-layouts-'));
const src = join(tmp, 'source');
const report = x => console.log(JSON.stringify(x));
const ms = start => +(performance.now() - start).toFixed(3);
const edition = 'historical_edition_sections';
const history = name => /^(historical_|document|sections_fts)/.test(name);
// Strong’s and historical body triggers both read the seal. Preserve metadata on both copies.
const shared = ['theologai_metadata', 'historical_corpus_seal'];
const projection = `SELECT e.rowid,e.edition_id,e.section_key,e.source_ordinal,e.display_label,e.heading,i.document_section_id
  FROM historical_edition_sections e JOIN historical_document_delivery_profiles p USING (edition_id)
  JOIN historical_section_identities i ON p.document_id=i.document_id AND i.section_key=e.section_key
  AND i.source_ordinal=e.source_ordinal ORDER BY e.rowid`;

// JSON batches measure comparable local transfer work. Include rowid to preserve FTS addresses.
function batches(db, sql, visit) {
  let rows = [];
  for (const row of db.prepare(sql).raw().iterate()) {
    rows.push(row);
    if (rows.length === 5000) { visit(JSON.stringify(rows)); rows = []; }
  }
  if (rows.length) visit(JSON.stringify(rows));
}
function checksum(db, sql) {
  const hash = createHash('sha256');
  batches(db, sql, json => hash.update(json));
  return hash.digest('hex');
}
function size(db, path) {
  const { fileBytes, dbstat, freelistPages, pageSize } = measureDatabaseCapacity(db, path);
  const bytes = re => dbstat.reduce((sum, row) => sum + (re.test(row.name) ? row.bytes : 0), 0);
  // Allocate shared passage and citation indexes by row share. Hold hierarchy-only pages fixed.
  let flatBytes = 0;
  if (bytes(/^document_sections$/)) {
    const fraction = from => db.prepare('SELECT avg(section_id IS NOT NULL) FROM ' + from).pluck().get();
    flatBytes = bytes(/historical_|document|edition_links|sections_fts/) - bytes(/historical_.*hierarch/)
      - bytes(/historical_passages|historical_scripture/) + bytes(/historical_passages/) * fraction('historical_passages')
      + bytes(/historical_scripture/) * fraction('historical_scripture_citations c JOIN historical_passages p ON c.passage_id=p.id');
  }
  return { flatBytes, fileBytes, free: freelistPages * pageSize, gate: D1_CORPUS_CAPACITY_LIMIT_BYTES - fileBytes, provider: 500e6 - fileBytes,
    at500MiB: 500 * 2**20 - fileBytes,
    flatFts: bytes(/^sections_fts_/), editionFts: bytes(/^historical_edition_sections_fts_/),
    bodies: bytes(/^document_sections$/), editions: bytes(/^historical_edition_sections$/), links: bytes(/^edition_links$/) };
}

function replay(source, name, select, dedup) {
  const path = join(tmp, name);
  const start = performance.now();
  const tables = source.prepare(`SELECT s.name,s.sql,l.type FROM sqlite_schema s
    JOIN pragma_table_list l ON l.name=s.name AND l.schema='main'
    WHERE l.type IN ('table','virtual') AND s.name NOT LIKE 'sqlite_%' ORDER BY s.rowid`).all()
    .filter(t => select(t.name) || shared.includes(t.name));
  const base = tables.filter(t => t.type === 'table' || t.name === 'strongs_fts');
  let payload = 0, rows = 0;
  for (const t of base) {
    t.query = 'SELECT rowid,* FROM ' + t.name + ' ORDER BY rowid';
    t.link = dedup && t.name === edition;
    t.files = [];
    batches(source, t.link ? projection : t.query, json => {
      payload += Buffer.byteLength(json);
      const file = join(tmp, name + t.name + t.files.length + '.json');
      writeFileSync(file, json);
      t.files.push(file);
    });
  }
  const exportMs = ms(start), loading = performance.now();
  const db = new Database(path);
  try {
    db.pragma('foreign_keys=OFF'); // load in source order, verify all constraints after the transaction
    db.transaction(() => {
      for (const t of base) {
        const table = t.link ? 'edition_links' : t.name;
        db.exec(t.link ? t.sql.replace(edition, table).replace('content TEXT NOT NULL',
          'body_id INTEGER NOT NULL REFERENCES document_sections(id)') : t.sql);
        const cols = db.pragma('table_info(' + table + ')').map(c => c.name);
        const insert = db.prepare(`INSERT INTO ${table}(rowid,${cols}) VALUES(?,${cols.map(() => '?')})`);
        for (const file of t.files) {
          for (const row of JSON.parse(readFileSync(file, 'utf8'))) { insert.run(row); rows++; }
        }
        if (t.link) db.exec(`CREATE VIEW historical_edition_sections AS
          SELECT e.rowid AS rowid,e.edition_id,e.section_key,e.source_ordinal,e.display_label,e.heading,d.content
          FROM edition_links e JOIN document_sections d ON d.id=e.body_id`);
      }
      for (const t of tables.filter(t => t.type === 'virtual' && t.name !== 'strongs_fts')) {
        db.exec(t.sql + `; INSERT INTO ${t.name}(${t.name}) VALUES('rebuild')`);
      }
      for (const obj of source.prepare(`SELECT tbl_name,sql FROM sqlite_schema WHERE type IN ('index','trigger') AND sql IS NOT NULL`).all()) {
        if (base.some(t => t.name === obj.tbl_name)) db.exec(dedup && obj.tbl_name === edition
          ? obj.sql.replace('ON ' + edition, 'ON edition_links') : obj.sql);
      }
      db.exec('ANALYZE');
    })();
    const importMs = ms(loading), verify = performance.now();
    for (const t of base) {
      const query = t.link ? 'SELECT rowid,edition_id,section_key,source_ordinal,display_label,heading,content FROM historical_edition_sections ORDER BY rowid' : t.query;
      assert.equal(checksum(db, query), checksum(source, t.query), t.name);
    }
    for (const {name} of tables.filter(t => t.type === 'virtual')) {
      db.exec(`INSERT INTO ${name}(${name},rank) VALUES('integrity-check',1)`);
    }
    if (dedup) assert.throws(() => db.exec('DELETE FROM edition_links WHERE rowid=(SELECT min(rowid) FROM edition_links)'), /corpus is sealed/);
    const stats = size(db, path);
    report({name, ...stats, payload, rows, exportMs, importMs, verifyMs: ms(verify)});
    return {path, ...stats};
  } finally { db.close(); }
}

function syntaxModel() {
  const db = new Database(':memory:');
  try {
    db.exec('CREATE TABLE v(k INTEGER PRIMARY KEY,body TEXT,edges TEXT)');
    const add = db.prepare('INSERT INTO v VALUES(?,?,?)');
    for (const {id, groups, tokens, edges} of corpus(false)) {
      add.run(id, JSON.stringify({groups,tokens}), JSON.stringify(edges));
    }
    return replay(db, 'syntax', () => true, false);
  } finally { db.close(); }
}

// Let local D1 allocate each backing file and identify it by a temporary table before seeding.
async function probe(layout, files, cases) {
  const bindings = Object.keys(files);
  const bytes = Object.values(files).reduce((sum,db) => sum + db.fileBytes, 0);
  report({layout, bytes, remainingIfEmpty: 5e9 - bytes, threeGenerations: bytes * 3});
  const state = join(tmp, 'state-' + layout);
  const config = {
    cf: false, modules: true, d1Persist: state, d1Databases: bindings,
    compatibilityDate: readFileSync('wrangler.toml', 'utf8').match(/^compatibility_date = "([^"]+)"/m)[1],
    outboundService: () => new Response('Offline benchmark', { status: 503 }),
  };
  const init = new Miniflare({...config, script:''});
  try {
    for (const key of bindings) {
      const d1 = await init.getD1Database(key);
      await d1.prepare('CREATE TABLE marker_' + key + '(x INTEGER)').run();
    }
  } finally { await init.dispose(); }
  const local = {};
  try {
    for (const f of readdirSync(state,{recursive:true}).filter(f => f.endsWith('.sqlite') && !f.endsWith('/metadata.sqlite'))) {
      const file = join(state,f);
      const db = new Database(file, { readonly: true });
      const key = db.prepare("SELECT substr(name,8) FROM sqlite_schema WHERE name GLOB 'marker_*'").pluck().get();
      db.close();
      for (const suffix of ['-wal','-shm']) rmSync(file+suffix,{force:true});
      copyFileSync(files[key].path,file);
      local[key] = new Database(files[key].path,{readonly:true});
    }
    assert.equal(Object.keys(local).length,bindings.length);
    const queries = cases.map(([label,key,sql,args]) => [label,files.all ? 'all' : key,sql,args]);
    const worker = new Miniflare({...config, script:`export default {async fetch(req,env) {
      const [,key,sql,args] = ${JSON.stringify(queries)}[Number(new URL(req.url).pathname.slice(1))];
      const {results,meta} = await env[key].prepare(sql).bind(...args).all();
      return Response.json({results,reads:meta.rows_read});
    }}`});
    try {
      for (const [i,[label,key,sql,args]] of queries.entries()) {
        const prepared = local[key].prepare(sql);
        const sqlite = [], workerd = [];
        let reads;
        for (let n = -5; n < 50; n++) {
          const start = performance.now();
          const rows = prepared.all(args);
          const elapsed = ms(start), dispatch = performance.now();
          const out = await (await worker.dispatchFetch('http://localhost/'+i)).json();
          if (n >= 0) { workerd.push(ms(dispatch)); sqlite.push(elapsed); }
          assert.ok(rows.length && Number.isInteger(out.reads));
          assert.deepEqual(rows,cases[i][4]);
          assert.deepEqual(out.results,rows);
          reads = Math.max(reads ?? 0,out.reads);
        }
        const latency = a => [a.sort((a,b)=>a-b)[24],a[47]];
        report({layout,label,sqlite:latency(sqlite),workerd:latency(workerd),reads});
      }
    } finally { await worker.dispose(); }
  } finally { for (const db of Object.values(local)) db.close(); }
}

function project(source, layouts) {
  const volumes = source.prepare('SELECT sum(length(CAST(content AS BLOB))) AS n FROM document_sections GROUP BY document_id ORDER BY n').pluck().all();
  const total = volumes.reduce((a,b) => a+b);
  const third = Math.floor(volumes.length/3);
  const mean = a => a.reduce((x,y) => x+y) / a.length;
  const mixes = [mean(volumes.slice(0,third)), mean(volumes), mean(volumes.slice(-third))];
  report({works:volumes.length,total,mixes});
  for (const [layout,db] of Object.entries(layouts)) {
    const slope = db.flatBytes / total;
    const projected = [50,100,250,500].map(n =>
      mixes.map(bytes => +((db.fileBytes + slope * bytes * (n-volumes.length))/2**20).toFixed(1)));
    report({layout,slope,projected});
  }
}

async function run(source) {
  const manifest = parseDataManifest(readFileSync('data/data-manifest.json'));
  assert.equal(source.prepare("SELECT value FROM theologai_metadata WHERE key='corpus_manifest_sha256'").pluck().get(), computeD1CorpusIdentity(manifest));
  const original = { path: src, ...size(source, src) };
  report({ name: 'original', ...original, path: undefined });
  const historical = replay(source,'history',history,true);
  const biblical = replay(source,'biblical',t => !history(t),false);
  const baseline = replay(source,'baseline',() => true,false);
  const single = replay(source,'single',() => true,true);
  assert.ok(single.fileBytes < baseline.fileBytes);
  const syntax = syntaxModel();
  project(source, {original,single,historical});
  const cases = [
    ['window','history',PASSAGE_WINDOW,[1,1,'summa-theologiae','I.q2.a3.respondeo']],
    ['citations','history',EXPLICIT_CITATIONS,[45,5,12,12]],
    ['search','history','SELECT rowid FROM sections_fts WHERE sections_fts MATCH ? ORDER BY rank,rowid LIMIT 5',['grace']],
    ['editionFTS','history',
      'SELECT rowid,substr(content,1,120) AS excerpt FROM historical_edition_sections_fts WHERE historical_edition_sections_fts MATCH ? ORDER BY rank,rowid LIMIT 5',['grace']],
    ['edition','history','SELECT substr(content,1,500) AS text FROM historical_edition_sections WHERE edition_id=? AND section_key=?',
      source.prepare('SELECT edition_id,section_key FROM historical_edition_sections ORDER BY rowid LIMIT 1').raw().get()],
    ['verse','biblical','SELECT word_text,lemma FROM morphology WHERE book=? AND chapter=? AND verse=? ORDER BY position',['John',3,16]],
  ];
  for (const c of cases) c.push(source.prepare(c[2]).all(c[3]));
  await probe('current',{all:original},cases);
  await probe('replay',{all:baseline},cases);
  await probe('dedup',{all:single},cases);
  await probe('split',{biblical,history:historical},cases);
  const db = new Database(syntax.path,{readonly:true});
  const sql = 'SELECT body,edges FROM v WHERE k=?';
  cases.push(['syntax','syntax',sql,[100],db.prepare(sql).all(100)]);
  db.close();
  await probe('three',{biblical,history:historical,syntax},cases);
}

try {
  const input = process.argv[2] ?? 'data/theologai.db';
  assert.ok(!existsSync(input + '-wal') && !existsSync(input + '-journal'), 'Use a closed, checkpointed build');
  copyFileSync(input, src);
  const source = new Database(src, { readonly: true });
  try { await run(source); } finally { source.close(); }
} finally { rmSync(tmp,{recursive:true,force:true}); }
