// Run with node --import tsx. The database and all MCP calls stay local.
import { readFileSync } from 'node:fs';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { BibleMCPServer } from '../src/server.ts';
import { buildLocalDocumentResourceUri } from '../src/kernel/documentResource.ts';
import { buildHistoricalHierarchyResourceUri } from '../src/kernel/historicalHierarchyResource.ts';

const questions = JSON.parse(readFileSync(new URL('../test/fixtures/historical-research-questions.json', import.meta.url), 'utf8'));
const server = new BibleMCPServer();
const client = new Client({ name: 'historical-research-evaluation', version: '1' });
const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
const report = [];
try {
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  for (const item of questions) {
    const observations = [];
    for (const { work, query, section } of item.targets) {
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
      observations.push({ work, rank: keys.includes(section) ? keys.indexOf(section) + 1 : null,
        ...(section ? { evidence: uri } : { catalogMiss: group.status === 'catalog_miss' }),
        ...(process.argv.includes('--evidence') && evidence ? { suppliedText: evidence.text } : {}),
        retrieved: keys });
    }
    report.push({ question: item.question, category: item.category, rubric: item.rubric, observations });
  }
  const targets = report.flatMap(item => item.observations);
  const present = targets.filter(target => target.evidence);
  const gaps = targets.filter(target => 'catalogMiss' in target);
  console.log(JSON.stringify({ questions: report.length, topFive: [present.filter(target => target.rank).length, present.length],
    catalogGaps: [gaps.filter(target => target.catalogMiss).length, gaps.length], report }, null, 2));
} finally {
  await client.close();
  await server.getServer().close();
}
