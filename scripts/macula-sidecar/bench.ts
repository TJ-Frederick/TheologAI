import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { buildSync } from 'esbuild';
import Database from 'better-sqlite3';
import { Miniflare } from 'miniflare';
import { corpus, layouts, stride, type Layout, type Verse, type Edge } from './model.js';
import { query, type Row, type Task } from './query.js';

const schema = (layout: Layout) => [
  'CREATE TABLE v(k INTEGER PRIMARY KEY,body TEXT' + (layout === 'inline' ? ',edges TEXT)' : ')'),
  ...(layout === 'inline' ? [] : ['CREATE TABLE e(k INTEGER PRIMARY KEY,edges TEXT)'])
];

function materialize(layout: Layout, stress: boolean) {
  const db = new Database(':memory:');
  const sample = new Map<number, Verse>();
  const ddl = schema(layout);
  const seed = [...ddl];
  try {
    db.exec(ddl.join(';'));
    const v = db.prepare(layout === 'inline' ? 'INSERT INTO v VALUES(?,?,?)' : 'INSERT INTO v VALUES(?,?)');
    const e = layout === 'inline' ? null : db.prepare('INSERT INTO e VALUES(?,?)');
    let writes = 0;
    db.transaction(() => {
      for (const verse of corpus(stress)) {
        const { id, groups, tokens, edges } = verse;
        const selected = id <= 3000 || (id > 23000 && id <= 24000);
        if (selected) sample.set(id, verse);
        function insert(table: 'v' | 'e', key: number, ...values: string[]) {
          (table === 'v' ? v : e!).run(key, ...values);
          writes++;
          if (selected) seed.push(`INSERT INTO ${table} VALUES(${key},${values.map(x => "'" + x.replaceAll("'", "''") + "'")})`);
        }
        const body = JSON.stringify({ groups, tokens });
        if (layout === 'inline') insert('v', id, body, JSON.stringify(edges));
        else {
          insert('v', id, body);
          if (layout === 'split') insert('e', id, JSON.stringify(edges));
          else {
            for (const source of new Set(edges.map(row => row[0]))) {
              insert('e', source, JSON.stringify(edges.filter(row => row[0] === source)));
            }
          }
        }
      }
    })();
    const bytes = Number(db.pragma('page_size', { simple: true })) * Number(db.pragma('page_count', { simple: true }));
    console.log({ layout, stress, writes, bytes, MiB: (bytes / 1048576).toFixed(3) });
    return { seed, sample };
  } finally { db.close(); }
}

function expected({ work, start }: Task, sample: Map<number, Verse>) {
  if (work !== 'chain') return Array.from({ length: work === 'verse' ? 1 : 5 }, (_, i) => sample.get(start + i)!);
  const edges: Edge[] = [];
  const visited = new Set<number>();
  let layer = [start];
  for (let hop = 0; hop < 3; hop++) {
    const next = new Set<number>();
    for (const v of layer.sort((a,b) => a-b)) {
      if (visited.has(v)) continue;
      visited.add(v);
      for (const edge of sample.get(v)!.edges) {
        if (edge[0] !== v * stride) continue;
        edges.push(edge);
        next.add(edge[2] / stride);
      }
    }
    layer = [...next];
  }
  return edges.slice(0,16);
}

type Result = { data: Verse[] | Edge[]; reads: number | null; calls?: [string, number[], Row[]][] };
function stats(list: number[]) {
  list.sort((a,b) => a-b);
  return [0.5, 0.95, 1].map(p => +list[Math.ceil(list.length*p)-1].toFixed(3));
}

async function benchmark(layout: Layout, stress: boolean, script: string) {
  const { seed, sample } = materialize(layout, stress);
  const mf = new Miniflare({ modules: true, script, compatibilityDate: '2026-07-01', d1Databases: ['DB'] });
  try {
    const db = await mf.getD1Database('DB');
    for (let i = 0; i < seed.length; i += 40) await db.exec(seed.slice(i, i+40).join(';\n'));
    const request = async (task: Task, probe = false) => {
      const response = await mf.dispatchFetch('http://localhost/', { method:'POST', body: JSON.stringify({ ...task, probe }) });
      if (!response.ok) throw Error(await response.text());
      return await response.json() as Result;
    };
    for (const work of ['verse', 'window', 'chain'] as const) {
      const times: number[] = [], reads: number[] = [], decode: number[] = [], payload: number[] = [], statements: number[] = [];
      for (let i = 0; i < 60; i++) {
        const start = (i % 2 ? 23001 : 1) + i * 10 + (Math.floor(i/2) % 10);
        const task = { layout, start, work };
        const probe = await request(task, true);
        assert.deepEqual(probe.data, expected(task, sample));
        const calls = probe.calls!;
        statements.push(calls.length);
        payload.push(Buffer.byteLength(JSON.stringify(calls.flatMap(c => c[2]))));
        const before = performance.now();
        for (let j = 0; j < 20; j++) {
          let index = 0;
          await query(task, async () => calls[index++][2]);
        }
        decode.push((performance.now()-before)/20);
        const t = performance.now();
        const result = await request(task);
        times.push(performance.now()-t);
        assert.deepEqual(result.data, probe.data);
        assert.equal(result.reads, probe.reads);
        if (result.reads !== null) reads.push(result.reads);
      }
      console.log(JSON.stringify({ work, reads: reads.length === times.length ? stats(reads) : null,
        statements: stats(statements), payload: stats(payload), ms: stats(times), replayMs: stats(decode) }));
    }
  } finally { await mf.dispose(); }
}

const script = buildSync({ entryPoints: ['scripts/macula-sidecar/query.ts'], bundle: true, format: 'esm', write: false }).outputFiles[0].text;
for (const stress of [false, true]) for (const layout of layouts) await benchmark(layout, stress, script);
