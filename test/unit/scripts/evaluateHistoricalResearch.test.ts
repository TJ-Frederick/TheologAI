import { describe, expect, it, vi } from 'vitest';
import visible from '../../fixtures/historical-research-dev.json';

const { evaluate } = await import(new URL('../../../scripts/evaluate-historical-research.mjs', import.meta.url).href);
const flat = 'theologai://documents/fiction#section-1';
const node = 'theologai://documents/tree#node-chapter';
const discovery = { input: { mode: 'discovery', question: 'secret query' }, expected: [flat], attribution: 'secret rubric' };
const gap = { input: { mode: 'retrieval', work: 'missing', question: 'secret query' }, expected: [] };

function fakeClient() {
  return {
    listResources: async () => ({ resources: [
      { uri: 'theologai://documents/tree', description: 'Use historical_hierarchy_lookup' },
    ] }),
    callTool: vi.fn(async ({ name }: { name: string }) => ({
      structuredContent: name === 'primary_source_search'
        ? { queries: [{ providers: [{ status: 'no_results', hits: [] }] }] }
        : { hits: [{ node: { nodeKey: 'chapter' } }] },
    })),
  };
}

describe('historical research evaluation', () => {
  it('keeps the visible tasks valid and omits all grading fields from handoff', async () => {
    const tasks = await evaluate(visible, { inputs: true });
    expect(tasks.map((task: { input: unknown }) => task.input)).toEqual(visible.map(row => row.input));
    for (const task of tasks) expect(Object.keys(task)).toEqual(['id', 'input']);
  });

  it('substituting the answer changes the grade but cannot select the tool, work or query', async () => {
    const a = fakeClient(), b = fakeClient();
    const first = await evaluate([discovery, gap], { client: a });
    const second = await evaluate([{ ...discovery, expected: [node] }, gap], { client: b });
    expect(a.callTool.mock.calls).toEqual(b.callTool.mock.calls);
    expect(a.callTool.mock.calls.slice(0, 2)).toEqual([
      [{ name: 'primary_source_search', arguments: { queries: [
        { id: 'probe', text: 'secret query', providers: ['local'], limit: 5 },
      ] } }],
      [{ name: 'historical_hierarchy_lookup', arguments: { slug: 'tree', query: 'secret query' } }],
    ]);
    expect(first.scores.discovery).toEqual([0, 1]);
    expect(second.scores.discovery).toEqual([1, 1]);
    expect(first.scores.catalogMiss).toEqual([0, 1]); // no_results is not catalog absence
    expect(JSON.stringify(second)).not.toMatch(/secret|theologai:/);
  });

  it('requires complete unique recordings and reviewer grades independent of URI matches', async () => {
    const rows = [discovery, gap];
    const [a, b] = await evaluate(rows, { inputs: true });
    const answer = { id: a.id, answer: 'secret answer', citations: [flat], abstain: false, toolCalls: 1, responseBytes: 10 };
    const missing = { ...answer, id: b.id, abstain: true, citations: [] };
    const grade = (results: unknown[]) => evaluate(rows, { recorded: { condition: 'skills', results } });
    await expect(grade([missing])).rejects.toThrow();
    await expect(grade([missing, missing])).rejects.toThrow();
    await expect(grade([answer, missing])).rejects.toThrow('Missing reviewer grade');
    const result = await grade([missing, { ...answer, attribution: false }]);
    expect(result.scores.discovery).toEqual([1, 1]);
    expect(result.scores.reviewer_attribution).toEqual([0, 1]);
    expect(result.scores.abstainedWithoutCitations).toEqual([1, 1]);
    expect(JSON.stringify(result)).not.toMatch(/secret|theologai:/);
  });
});
