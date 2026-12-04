// Run with node --import tsx. The database and all MCP calls stay local.
import { readFileSync } from 'node:fs';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { BibleMCPServer } from '../src/server.ts';
import { buildLocalDocumentResourceUri } from '../src/kernel/documentResource.ts';
import { buildHistoricalHierarchyResourceUri } from '../src/kernel/historicalHierarchyResource.ts';

const vocabulary = process.argv.includes('--held-out-vocabulary');
const fixture = vocabulary ? 'historical-vocabulary-held-out' : 'historical-research-questions';
const entries = JSON.parse(readFileSync(new URL('../test/fixtures/' + fixture + '.json', import.meta.url), 'utf8'));
const questions = vocabulary ? entries.map(({work, query, section, rubric}) =>
  ({ question: query, category: 'held-out', targets: [{work, query, section}], rubric })) : entries;
const server = new BibleMCPServer();
const client = new Client({ name: 'historical-research-evaluation', version: '1' });
const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
const report = [];
const expanded = process.argv.includes('--expanded-corpus');
const score = values => [values.filter(Boolean).length, values.length];
async function classic(args) {
  const response = await client.callTool({ name: 'classic_text_lookup', arguments: args });
  if (response.isError) throw new Error(JSON.stringify(response.content));
  return response.structuredContent;
}
try {
  await server.connect(serverTransport);
  await client.connect(clientTransport);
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
} finally {
  await client.close();
  await server.getServer().close();
}
