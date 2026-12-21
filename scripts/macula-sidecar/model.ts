// Synthetic only. Membership totals from scripts/macula-source-contract.ts,
// Hebrew language counts and relationship policy from SOURCE-CONTRACT.json.
export const totals = { tokens: 613652, groups: 441272, memberships: 1965769, hebrew: 475911 };
export const layouts = ['inline', 'split', 'indexed'] as const;
export type Layout = typeof layouts[number];
export type Edge = [source: number, kind: 'participantref' | 'subjref' | 'referent', target: number];
export type Group = [id: number, parent: number, cls: number, role: number, rule: number, headOrRule: number];
export type Token = [group: number, cls: number, role: number, lang?: 'H' | 'A'];
export type Verse = { id: number; groups: Group[]; tokens: Token[]; edges: Edge[] };
export const stride = 256;
export const verseOf = (token: number) => Math.floor(token / stride);
const hebrew = (id: number) => id <= 23000;

export function resolve(edges: Edge[], ids: Set<number>) {
  return edges.filter(([from, kind, to]) => ids.has(from) && ids.has(to)
    && hebrew(verseOf(from)) === hebrew(verseOf(to))
    && (kind === 'subjref' || kind === (hebrew(verseOf(from)) ? 'participantref' : 'referent')));
}

// Spread a fixed total over unequal intervals without rounding drift.
function share(start: number, length: number, total: number, scale = totals.tokens) {
  return Math.floor((start + length) * total / scale) - Math.floor(start * total / scale);
}

export function* corpus(stress: boolean): Generator<Verse> {
  let offset = 0;
  for (const [first, verses, count] of [[1, 23000, totals.hebrew], [23001, 8000, totals.tokens - totals.hebrew]]) {
    for (let block = first; block < first + verses; block += 10) {
      const size = share(block - first, 10, count, verses);
      const lengths = stress ? [65, 8, 9, 10, 11, 12, 13, 14, 15] : [12, 14, 16, 17, 18, 19, 20, 21, 22];
      lengths.push(size - lengths.reduce((a, b) => a + b));
      const ids = new Set<number>();
      const batch: Verse[] = [];
      for (const [i, n] of lengths.entries()) {
        const id = block + i;
        const base = id * stride;
        // Each pair shares a root. Store its definition in both verse projections.
        const root = (id - i % 2) * stride;
        const groups: Group[] = [[root, 0, 1, 0, 1, 1]];
        const local = share(offset, n, totals.groups - 15500);
        const deep = share(offset, n, totals.memberships - 3 * totals.tokens);
        for (let j = 1; j <= local; j++) {
          const parent = j === 1 ? root : j === local ? base + 2 : base + 1;
          groups.push([base + j, parent, j % 8, j % 5, (base + j) % (stress ? 997 : 47), hebrew(id) ? 1 : j % 7]);
        }
        const tokens: Token[] = [];
        const raw: Edge[] = [];
        for (let j = 0; j < n; j++) {
          const source = base + j;
          ids.add(source);
          const leaf = j < deep ? local : 2 + (j - deep) % (local - 2);
          const token: Token = [base + leaf, (offset + j) % 12, j % 6];
          if (hebrew(id)) token.push(share(offset + j, 1, 7549, totals.hebrew) ? 'A' : 'H');
          tokens.push(token);
          if (j % (stress ? 3 : 12) === 0) {
            const target = (block + (i + 1) % 10) * stride;
            raw.push([source, i % 2 ? 'subjref' : hebrew(id) ? 'participantref' : 'referent', target]);
            if (stress && !j) raw.push([source, 'subjref', (block + (i + 3) % 10) * stride]);
          }
        }
        if (id <= 9) raw.push([base, id <= 4 ? 'participantref' : 'subjref', base + 255]);
        batch.push({ id, tokens, groups, edges: raw });
        offset += n;
      }
      // Resolve before sampling. Synthetic relationships never leave a ten-verse block.
      for (const verse of batch) yield { ...verse, edges: resolve(verse.edges, ids) };
    }
  }
}
