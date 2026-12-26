import { fictionalPublications, hierarchyStatements } from '../../fixtures/historicalFixtures.js';
import { HistoricalHierarchyService } from '../../../src/services/historical/HistoricalHierarchyService.js';
import { HistoricalHierarchyRepository } from '../../../src/adapters/data/HistoricalHierarchyRepository.js';
import { HistoricalDocumentRepository } from '../../../src/adapters/data/HistoricalDocumentRepository.js';
import { LocalPrimarySourceSearchProvider } from '../../../src/services/historical/LocalPrimarySourceSearchProvider.js';
import Database from 'better-sqlite3';
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { composeLocalPrimarySourceFtsQuery, localPrimarySourceSearchSql } from '../../../src/adapters/shared/primarySourceSearchSql.js';
import { baselineWorkDiverseSql, fictionalEditions, fictionalSql, workDiverseCases, workDiverseFixtureSql } from '../../worker-runtime/workDiverseFixture.js';

it('returns the original work-diversity rows on native SQLite, including ordered lookahead', () => {
  const db = new Database(':memory:');
  try {
    db.pragma('foreign_keys = ON');
    for (const path of readdirSync('migrations').filter(path => path.endsWith('.sql')).sort()) {
      db.exec(readFileSync(`migrations/${path}`, 'utf8'));
    }
    for (const statement of workDiverseFixtureSql) db.exec(statement);
    for (const { text, match, ids, expected } of workDiverseCases) {
      const old = db.prepare(baselineWorkDiverseSql(ids !== undefined));
      const candidate = db.prepare(localPrimarySourceSearchSql('work_diversity', ids?.length));
      const parameters = [composeLocalPrimarySourceFtsQuery(text, match), ...(ids ? [JSON.stringify(ids)] : [])];
      for (const limit of [1, 2, Math.max(expected.length - 1, 1), Math.max(expected.length, 1), expected.length + 1]) {
        const rows = candidate.all(...parameters, limit) as { id: number }[];
        expect(rows).toEqual(old.all(...parameters, limit));
        expect(rows.map(row => row.id)).toEqual(expected.slice(0, limit));
      }
    }
    const context = composeLocalPrimarySourceFtsQuery('café grâce', 'all_terms');
    const params = [context, 1];
    const old = db.prepare(baselineWorkDiverseSql(false));
    const candidate = db.prepare(localPrimarySourceSearchSql('work_diversity'));
    expect(candidate.all(...params)).toEqual(old.all(...params));
    expect(old.get(...params)).toMatchObject({ id: 101, section_key: 'first', content: 'café grâce' });
  } finally {
    db.close();
  }
});

it.each(fictionalPublications)('retains scope and multiple terms on SQLite including %s', async (slug, label, creator) => {
  const db = new Database(':memory:');
  try {
    for (const path of readdirSync('migrations').filter(path => path.endsWith('.sql')).sort()) {
      db.exec(readFileSync(`migrations/${path}`, 'utf8'));
    }
    for (const sql of fictionalSql) db.exec(sql);
    const repo = new HistoricalDocumentRepository(db);
    const provider = new LocalPrimarySourceSearchProvider(repo, new HistoricalHierarchyService(new HistoricalHierarchyRepository(db)));
    for (const [sql, ...args] of hierarchyStatements(slug, label, creator)) db.prepare(sql).run(...args);
    const node = await provider.search({ author: creator, text: 'amber crystals revolving' });
    expect(node.hits).toMatchObject([{ title: label, locator: { documentId: slug, nodeKey: 'chapter:1' } }]);
    expect(node.notices[0]).toContain('Relaxed search');
    for (const { work, title, author } of fictionalEditions) {
      const scope = { author, startYear: 1800, endYear: 1800 };
      const text = 'How does the zircon pendulum revolve?';
      const result = await provider.search({ text, ...scope });
      expect(result.hits).toMatchObject([{ title, locator: { documentId: work, sectionKey: 'motion' } }]);
      expect(result.notices[0]).toContain('Relaxed search after zero strict hits. Required at least 2 of 3');
      expect((await provider.search({ text, ...scope, match: 'phrase' })).hits).toEqual([]);
      expect((await provider.search({ text: 'zircon pendulum oscillates', ...scope })).notices).toEqual([]);
      expect((await provider.search({ text: 'zircon escapement revolves', ...scope })).hits).toEqual([]);
      expect((await provider.search({ text: 'zircon pendulum 1820', ...scope })).hits).toEqual([]);
      expect((await provider.search({ text: 'zircon not pendulum', ...scope })).hits).toEqual([]);
      for (const mode of ['literal', 'legacy', 'general', 'combined'] as const) {
        const probe = new LocalPrimarySourceSearchProvider(repo, undefined, mode);
        const hits = (await probe.search({ text, work })).hits;
        expect(hits.length).toBe(mode === 'general' || mode === 'combined' ? 1 : 0);
      }
    }
  } finally {
    db.close();
  }
});

it.runIf(process.env.THEOLOGAI_TEST_DATABASE_PATH)('retries natural language on both real indexes', async () => {
  const db = new Database(process.env.THEOLOGAI_TEST_DATABASE_PATH!, { readonly: true, fileMustExist: true });
  try {
    const repo = new HistoricalDocumentRepository(db);
    const hierarchy = new HistoricalHierarchyService(new HistoricalHierarchyRepository(db));
    const provider = new LocalPrimarySourceSearchProvider(repo, hierarchy);
    const text = 'How does providence govern creatures?';
    for (const [work, locator] of [
      ['westminster-confession', { sectionKey: '5' }],
      ['summa-theologiae', { nodeKey: 'article:prima.q103.a001' }],
    ] as const) {
      const result = await provider.search({ text, work });
      expect(result.notices[0]).toContain('Relaxed search');
      expect(result.hits[0]?.locator).toMatchObject({ documentId: work, ...locator });
    }
    const strict = await provider.search({ text, limit: 2 });
    expect(strict.notices.join(' ')).not.toContain('Relaxed search');
    expect(strict.hits.map(hit => hit.locator.kind)).toEqual(['local_section', 'local_section']);
    const both = await provider.search({ text: 'zirconium providence creatures', limit: 2 });
    expect(both.hits.map(hit => hit.locator.kind)).toEqual(['local_section', 'local_node']);
  } finally {
    db.close();
  }
});
