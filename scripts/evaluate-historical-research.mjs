// node --import tsx scripts/evaluate-historical-research.mjs --dev [--no-vocabulary]
// --strategy literal|legacy|general|combined. --no-vocabulary is the literal control.
// --two-surface reproduces separate discovery with up to five leads per reader.
// Replace --dev with --fixture /absolute/private.json for reviewer-owned cases.
// JSON array of { input, expected: [exact URI, ...], attribution?, qualification? }.
// See historical-research-dev.json for input shapes. Empty expected = abstain (missing work or unsupported discovery).
// Discovery questions are short search terms within both tools' limits, no work hints.
// --inputs explicitly prints ONLY the input and its id for a separate agent run.
// Give each id/input to a fresh isolated agent, never the batch (tasks may overlap).
// Ask for all matching sources, their claims in context, and canonical document
// #section- or #node- URIs. Record an abstention if the named source is absent.
// Keep private inputs, recordings and manual rubrics outside the checkout.
// --recorded path grades { condition: "tools"|"skills", results: [{ id, answer,
// citations: [URI,...], abstain, toolCalls, responseBytes, attribution?, qualification? }] }.
// Reviewer adds boolean grades for each applicable rubric after reading each answer.
// No agent execution or semantic judging here. Scores are [successes, total].
// Counts include JSON result bytes (tools + resource operations, excluding handshake).
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { BibleMCPServer } from '../src/server.ts';
import { buildLocalDocumentResourceUri, parseLocalDocumentResourceUri } from '../src/kernel/documentResource.ts';
import { buildHistoricalHierarchyResourceUri, parseHistoricalHierarchyResourceUri } from '../src/kernel/historicalHierarchyResource.ts';
import { createCompositionRoot } from '../src/tools/v2/index.ts';
import { bindPrimarySourceSearch } from '../src/tools/v2/primarySourceSearch.ts';
import { PrimarySourceSearchService } from '../src/services/historical/PrimarySourceSearchService.ts';
import { LocalPrimarySourceSearchProvider } from '../src/services/historical/LocalPrimarySourceSearchProvider.ts';
import { HistoricalDocumentRepository } from '../src/adapters/data/HistoricalDocumentRepository.ts';
import { getDatabase } from '../src/adapters/shared/Database.ts';

const score = values => [values.filter(Boolean).length, values.length];
const text = z.string().trim().min(1);
const uris = z.array(text.refine(uri => !!(parseLocalDocumentResourceUri(uri)?.sectionId ||
  parseHistoricalHierarchyResourceUri(uri)?.nodeKey))).refine(xs => new Set(xs).size === xs.length);
const input = z.union([
  z.strictObject({ mode: z.literal('discovery'), question: text }),
  z.strictObject({ mode: z.literal('retrieval'), question: text, work: text }),
  z.strictObject({ mode: z.literal('citation'), question: text, work: text, ref: text }),
  z.strictObject({ mode: z.literal('citation'), question: text, scripture: text }),
  z.strictObject({ mode: z.literal('reading'), question: text, supplied: uris.refine(xs => xs.length > 0) }),
]);
const cases = z.array(z.strictObject({ input, expected: uris, attribution: text.optional(), qualification: text.optional() }))
  .min(1).refine(rows => rows.every(row => row.expected.length ||
    (['retrieval', 'discovery'].includes(row.input.mode) && !row.attribution && !row.qualification)));
const count = z.number().int().nonnegative();
const recording = z.strictObject({
  condition: z.enum(['tools', 'skills']),
  results: z.array(z.strictObject({ id: text, answer: text, citations: uris, abstain: z.boolean(),
    toolCalls: count, responseBytes: count, attribution: z.boolean().optional(), qualification: z.boolean().optional() })),
});

function evaluationRoot(twoSurface, strategy) {
  const root = createCompositionRoot();
  const repo = new HistoricalDocumentRepository(getDatabase());
  const local = new LocalPrimarySourceSearchProvider(repo,
    twoSurface ? undefined : root.services.historicalHierarchyService,
    strategy);
  const service = new PrimarySourceSearchService(local, {}, root.primarySourceContract);
  const binding = bindPrimarySourceSearch(service, root.primarySourceContract);
  root.tools = root.tools.map(tool => tool === root.primarySourceSearch.tool ? binding.tool : tool);
  root.primarySourceSearch = binding;
  return root;
}

async function probe(client, { mode, question, work, ref, scripture, supplied }, twoSurface) {
  let responseBytes = 0, toolCalls = 0, resourceCalls = 0, catalogMiss = false;
  const citations = [];
  async function measure(promise) {
    const result = await promise;
    responseBytes += Buffer.byteLength(JSON.stringify(result));
    if (result.isError) throw new Error('MCP probe failed');
    return result;
  }
  async function call(name, args) {
    toolCalls++;
    return (await measure(client.callTool({ name, arguments: args }))).structuredContent;
  }
  if (mode === 'reading') {
    for (const uri of supplied) {
      resourceCalls++;
      const { contents } = await measure(client.readResource({ uri }));
      if (contents.some(row => row.uri === uri && row.text)) citations.push(uri);
    }
  } else if (mode === 'citation') {
    const result = await call('classic_text_lookup', scripture ? { scripture } : { work, ref });
    const rows = scripture ? result.catena.hits : result.passage.passages.filter(row => row.ref === ref);
    citations.push(...rows.slice(0, 5).map(row => row.sourceUri));
  } else {
    let hierarchies = [];
    if (twoSurface) {
      resourceCalls++;
      const { resources } = await measure(client.listResources());
      hierarchies = resources.filter(r => r.description?.includes('historical_hierarchy_lookup'))
        .map(r => parseHistoricalHierarchyResourceUri(r.uri)?.publicSlug);
      if (!hierarchies.length || hierarchies.includes(undefined)) throw new Error('Missing hierarchy catalog');
    }
    if (!hierarchies.includes(work)) {
      const query = { id: 'probe', text: question, ...(work ? { work } : {}), providers: ['local'], limit: 5 };
      const result = await call('primary_source_search', { queries: [query] });
      const group = result.queries[0].providers[0];
      if (!['ok', 'no_results', 'catalog_miss'].includes(group.status)) throw new Error('Search unavailable');
      catalogMiss = group.status === 'catalog_miss';
      citations.push(...group.hits.map(hit => hit.locator.uri));
    }
    for (const slug of hierarchies.filter(slug => !work || work === slug)) {
      const result = await call('historical_hierarchy_lookup', { slug, query: question });
      citations.push(...result.hits.slice(0, 5).map(hit => buildHistoricalHierarchyResourceUri(slug, hit.node.nodeKey)));
    }
  }
  return { citations, catalogMiss, toolCalls, resourceCalls, responseBytes };
}

export async function evaluate(data, { client, inputs, recorded, strategy = 'combined', twoSurface } = {}) {
  const rows = cases.parse(data);
  const tasks = rows.map(({ input }) => ({
    id: createHash('sha256').update(JSON.stringify(input)).digest('hex'), input,
  }));
  if (new Set(tasks.map(task => task.id)).size !== rows.length) throw new Error('Duplicate inputs');
  if (inputs) return tasks;
  const run = recorded === undefined ? undefined : recording.parse(recorded);
  if (run && run.results.length !== rows.length) throw new Error('Incomplete recording');
  const scores = {};
  // Micro-average exact locator overlap per query, excluding supplied evidence.
  // Gold sets can be incomplete. This measures agreement, not semantic relevance.
  let matched = 0, returned = 0, relevant = 0;
  const mark = (key, success) => (scores[key] ??= []).push(success);
  let toolCalls = 0, resourceCalls = 0, responseBytes = 0;
  for (const [index, { id, input }] of tasks.entries()) {
    const row = rows[index];
    const result = run ? run.results.find(r => r.id === id) : await probe(client, input, twoSurface);
    if (!result) throw new Error('Missing recording');
    toolCalls += result.toolCalls;
    resourceCalls += result.resourceCalls ?? 0;
    responseBytes += result.responseBytes;
    const { expected } = row;
    if (input.mode === 'discovery' || input.mode === 'retrieval') {
      const leads = new Set(result.citations);
      matched += expected.filter(uri => leads.has(uri)).length;
      returned += leads.size;
      relevant += expected.length;
    }
    const complete = expected.every(uri => result.citations.includes(uri));
    if (run) {
      const exact = complete && expected.length === result.citations.length;
      if (expected.length) mark('exactCitationSet', exact && !result.abstain);
      mark('abstentionDecision', result.abstain === !expected.length);
      for (const key of ['attribution', 'qualification']) {
        if (row[key] && result[key] === undefined) throw new Error('Missing reviewer grade');
        if (row[key]) mark('reviewer_' + key, !result.abstain && result[key]);
      }
    }
    if (!expected.length) {
      if (run) mark('abstainedWithoutCitations', result.abstain && !result.citations.length);
      else if (input.work) mark('catalogMiss', result.catalogMiss);
      else mark('unscopedNoMatch', !result.citations.length);
    } else {
      const covered = complete && !result.abstain;
      mark(input.mode === 'reading' && !run ? 'suppliedReadable' : input.mode, covered);
      if (input.mode !== 'reading' && expected.length > 1) mark('multiTarget', covered);
    }
  }
  return { condition: run?.condition ?? strategy, cases: rows.length,
    ...(!run && { surface: twoSurface ? 'separate' : 'unified' }),
    toolCalls, ...(!run && { resourceCalls }), responseBytes,
    searchPrecision: [matched, returned], searchRecall: [matched, relevant],
    scores: Object.fromEntries(Object.entries(scores).map(([key, values]) => [key, score(values)])) };
}

async function main() {
  const boolean = { type: 'boolean' }, string = { type: 'string' };
  const { values: flags } = parseArgs({ options: { dev: boolean, fixture: string, inputs: boolean,
    recorded: string, strategy: string, 'two-surface': boolean, 'no-vocabulary': boolean, 'held-out-vocabulary': boolean, 'expanded-corpus': boolean, evidence: boolean } });
  const modern = flags.dev || flags.fixture !== undefined;
  const twoSurface = flags['two-surface'];
  const noVocabulary = flags['no-vocabulary'];
  const strategy = noVocabulary ? 'literal' : flags.strategy ?? (twoSurface ? 'legacy' : 'combined');
  if (flags.strategy !== undefined && (!modern || noVocabulary || flags.inputs || flags.recorded !== undefined ||
    !['literal', 'legacy', 'general', 'combined'].includes(flags.strategy))) throw new Error('Invalid strategy');
  if (twoSurface && (!modern || flags.recorded !== undefined || flags.inputs)
    || flags.dev && flags.fixture !== undefined || modern && (flags.evidence || flags['held-out-vocabulary'] || flags['expanded-corpus'])
    || (flags.inputs || flags.recorded !== undefined || noVocabulary) && !modern
    || [flags.inputs, flags.recorded !== undefined, noVocabulary].filter(Boolean).length > 1) throw new Error('Invalid flags');
  const load = path => JSON.parse(readFileSync(path, 'utf8'));
  const data = modern && load(flags.fixture ?? new URL('../test/fixtures/historical-research-dev.json', import.meta.url));
  if (flags.inputs || flags.recorded !== undefined) {
    const recorded = flags.inputs ? undefined : load(flags.recorded);
    return console.log(JSON.stringify(await evaluate(data, { inputs: flags.inputs, recorded }), null, 2));
  }
  const server = new BibleMCPServer(twoSurface || strategy !== 'combined' ? evaluationRoot(twoSurface, strategy) : undefined);
  const client = new Client({ name: 'historical-research-evaluation', version: '1' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    if (modern) console.log(JSON.stringify(await evaluate(data, { client, strategy, twoSurface }), null, 2));
    else await legacy(client);
  } finally {
    await client.close();
    await server.getServer().close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch(error => {
    if (!process.argv.some(arg => arg.startsWith('--fixture') || arg.startsWith('--recorded'))) throw error;
    console.error('Evaluation failed. Check private input format, flags, complete grades and local MCP availability.');
    process.exitCode = 1;
  });
}

// Original public, work-scoped regression suites and evidence report.
async function legacy(client) {
  const vocabulary = process.argv.includes('--held-out-vocabulary');
  const fixture = vocabulary ? 'historical-vocabulary-held-out' : 'historical-research-questions';
  const entries = JSON.parse(readFileSync(new URL('../test/fixtures/' + fixture + '.json', import.meta.url), 'utf8'));
  const questions = vocabulary ? entries.map(({work, query, section, rubric}) =>
    ({ question: query, category: 'held-out', targets: [{work, query, section}], rubric })) : entries;
  const report = [];
  const expanded = process.argv.includes('--expanded-corpus');
  async function classic(args) {
    const response = await client.callTool({ name: 'classic_text_lookup', arguments: args });
    if (response.isError) throw new Error(JSON.stringify(response.content));
    return response.structuredContent;
  }
  for (const item of questions) {
    const observations = [];
    for (const target of item.targets) {
      const { work, query } = target;
      const section = expanded ? target.acquiredSection ?? target.section : target.section;
      const hierarchy = work === 'summa-theologiae';
      const response = await client.callTool(hierarchy
        ? { name: 'historical_hierarchy_lookup', arguments: { slug: work, query } }
        : { name: 'primary_source_search', arguments: { queries: [{ id: 'probe', text: query, work, providers: ['local'], limit: 5 }] } });
      if (response.isError) throw new Error(JSON.stringify(response.content));
      const group = hierarchy ? response.structuredContent : response.structuredContent.queries[0].providers[0];
      const keys = group.hits.slice(0, 5).map(hit => hierarchy ? hit.node.nodeKey : hit.locator.sectionKey);
      const uri = section && (hierarchy ? buildHistoricalHierarchyResourceUri(work, section) : buildLocalDocumentResourceUri(work, section));
      // Check gold locators even when search misses. This supplies an independent
      // reading condition and catches stale fixtures before reporting scores.
      const evidence = uri && (await client.readResource({ uri })).contents[0];
      if (uri && (evidence?.uri !== uri || !evidence.text)) throw new Error('Unreadable evidence: ' + uri);
      // Run the route named by the question before comparing its results to the gold URI.
      let routedRank;
      if (expanded && target.requestedRef) {
        const { passage } = await classic({ work, ref: target.requestedRef, contextWindow: 1 });
        const selected = passage.passages.find(row => row.ref === target.requestedRef);
        routedRank = selected?.sourceUri === uri ? 1 : null;
      } else if (expanded && target.requestedVerse) {
        const { catena } = await classic({ scripture: target.requestedVerse });
        const index = catena.hits.slice(0, 5).findIndex(hit => hit.sourceUri === uri);
        routedRank = index < 0 ? null : index + 1;
      }
      observations.push({ work, ...(routedRank === undefined ? {} : { routedRank }), rank: keys.includes(section) ? keys.indexOf(section) + 1 : null,
        ...(vocabulary ? { notices: group.notices } : {}),
        ...(section ? { evidence: uri } : { catalogMiss: group.status === 'catalog_miss' }),
        ...(process.argv.includes('--evidence') && evidence ? { suppliedText: evidence.text } : {}),
        retrieved: keys });
    }
    report.push({ question: item.question, category: item.category, rubric: item.rubric, observations });
  }
  const targets = report.flatMap(item => item.observations);
  const present = targets.filter(target => target.evidence);
  const gaps = targets.filter(target => 'catalogMiss' in target);
  const heldOut = report.filter(item => item.category === 'held-out').flatMap(item => item.observations).filter(target => target.evidence);
  const routed = present.filter(target => 'routedRank' in target);
  console.log(JSON.stringify({ questions: report.length, topFive: score(present.map(target => target.rank)),
    heldOutTopFive: score(heldOut.map(target => target.rank)), catalogGaps: score(gaps.map(target => target.catalogMiss)),
    ...(expanded ? { citedQuestionRouteTopFive: score(routed.map(target => target.routedRank)),
      searchOrCitedRouteTopFive: score(present.map(target => target.rank || target.routedRank)) } : {}),
    report }, null, 2));
}
