import { stride, verseOf, type Layout, type Edge, type Verse } from './model.js';

export type Task = { layout: Layout; start: number; work: 'verse' | 'window' | 'chain' };
export type Row = { k: number; body?: string; edges?: string };
export type Read = (sql: string, args: number[]) => Promise<Row[]>;

export async function query({ layout, start, work }: Task, read: Read) {
  const indexed = layout === 'indexed';
  const inline = layout === 'inline';
  const table = inline ? 'v' : 'e';
  if (work !== 'chain') {
    const end = start + (work === 'window' ? 4 : 0);
    const rows = await read('SELECT * FROM v WHERE k BETWEEN ? AND ? ORDER BY k', [start, end]);
    const extra = inline ? [] : await read('SELECT * FROM e WHERE k BETWEEN ? AND ? ORDER BY k',
      indexed ? [start * stride, (end + 1) * stride - 1] : [start, end]);
    const edges = extra.flatMap(r => JSON.parse(r.edges!) as Edge[]);
    return rows.map(row => ({
      id: row.k, ...JSON.parse(row.body!),
      edges: inline ? JSON.parse(row.edges!) : edges.filter(e => verseOf(e[0]) === row.k)
    } as Verse));
  }

  let frontier = [start * stride];
  const seen = new Set<number>();
  const result: Edge[] = [];
  for (let depth = 0; depth < 3 && frontier.length; depth++) {
    const keys = [...new Set(frontier.map(t => indexed ? t : verseOf(t)))];
    const rows = await read(`SELECT edges FROM ${table} WHERE k IN (${keys.map(() => '?')}) ORDER BY k`, keys);
    frontier.forEach(t => seen.add(t));
    const next = new Set<number>();
    for (const row of rows) {
      for (const edge of JSON.parse(row.edges!) as Edge[]) {
        if (!frontier.includes(edge[0])) continue;
        result.push(edge);
        if (result.length === 16) return result;
        if (!seen.has(edge[2])) next.add(edge[2]);
      }
    }
    frontier = [...next];
  }
  return result;
}

export default {
  async fetch(request: Request, { DB }: { DB: D1Database }) {
    let reads: number | null = 0;
    const calls: [string, number[], Row[]][] = [];
    const task = await request.json() as Task & { probe?: boolean };
    const data = await query(task, async (sql, args) => {
      const { results, meta } = await DB.prepare(sql).bind(...args).all<Row>();
      reads = reads !== null && Number.isSafeInteger(meta.rows_read) && meta.rows_read >= 0
        ? reads + meta.rows_read : null;
      calls.push([sql, args, results]);
      return results;
    });
    return Response.json({ data, reads, calls: task.probe ? calls : undefined });
  }
};
