import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { corpus, resolve, stride, totals, verseOf, type Edge } from '../../../scripts/macula-sidecar/model.js';
import { query } from '../../../scripts/macula-sidecar/query.js';

describe('inactive MACULA sidecar', () => {
  it('drops the audited mix of missing targets and never repairs or crosses corpora', () => {
    const a = stride, b = 2 * stride, g = 23001 * stride;
    const missing: Edge[] = Array.from({ length: 9 }, (_, i) =>
      [a, i < 4 ? 'participantref' : 'subjref', b + i + 1]);
    const valid: Edge[] = [[a, 'participantref', b], [b, 'subjref', a], [g, 'referent', g+1]];
    expect(resolve([...valid, ...missing, [g, 'referent', g+2], [a, 'subjref', g],
      [a, 'referent', b], [g, 'participantref', g+1], [b+1, 'subjref', a]],
    new Set([a,b,g,g+1]))).toEqual(valid);
  });

  it.each([false,true])('preserves audited scales, nesting and block closure (stress=%s)', stress => {
    let tokens = 0, groups = 0, memberships = 0, hebrew = 0, aramaic = 0;
    const sizes = new Map<number, number>();
    for (const v of corpus(stress)) {
      sizes.set(v.id, v.tokens.length);
      const parents = new Map(v.groups.map(g => [g[0], g[1]]));
      if (v.groups[0][0] !== (v.id - (v.id+1)%2)*stride) throw Error('lost shared root');
      groups += parents.size - Number(v.id % 2 === 0);
      for (const [leaf,,,lang] of v.tokens) {
        tokens++;
        if (Boolean(lang) !== (v.id <= 23000)) throw Error('unexpected language evidence');
        if (lang) hebrew++;
        if (lang === 'A') aramaic++;
        let depth = 0;
        for (let node = leaf; node; node = parents.get(node)!) {
          if (!parents.has(node) || ++depth > parents.size) throw Error('broken group');
          memberships++;
        }
      }
      for (const [from,,to] of v.edges) {
        if (verseOf(from) !== v.id || Math.floor((verseOf(to)-1)/10) !== Math.floor((v.id-1)/10)
          || to % stride !== 0) throw Error('unresolved edge');
      }
    }
    expect(sizes.size).toBe(31000);
    expect({tokens, groups, memberships, hebrew}).toEqual(totals);
    expect(aramaic).toBe(7549);
  });

  it('terminates cycles and caps fan-out', async () => {
    const chain = (edges: Edge[]) => query({start:1, layout:'inline', work:'chain'},
      async () => [{k:1,edges:JSON.stringify(edges)}]);
    expect(await chain([[stride,'subjref',stride]])).toHaveLength(1);
    expect(await chain(Array.from({length:30}, (_,i) => [stride,'subjref',stride+i]))).toHaveLength(16);
  });

  it('stays within implementation and memo limits', () => {
    const lines = (path: string) => readFileSync(path, 'utf8').replace(/\n$/, '').split('\n').length;
    const root = 'scripts/macula-sidecar/';
    const files = readdirSync(root, {recursive:true, encoding:'utf8'}).filter(f => f.endsWith('.ts'));
    expect(files.reduce((n,f) => n + lines(root + f), 0)).toBeLessThan(700);
    expect(lines('docs/MACULA-STORAGE-PROTOTYPE.md')).toBeLessThanOrEqual(150);
  });
});
