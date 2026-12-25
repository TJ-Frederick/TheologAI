import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { expect, it } from 'vitest';
import { createCompositionRoot } from '../../../src/tools/v2/index.js';
import { loadHistoricalSourcePacks, materializeHistoricalSourcePacks } from '../../../scripts/historical-source-packs.js';
import { indexHistoricalPassages } from '../../../scripts/index-historical-passages.js';
import { checkSpineSearch, spinePack3 } from '../../fixtures/spinePack3.js';

it('resolves each pack 3 search through the Node tools on the materialized editions', async () => {
  const db = new Database(':memory:');
  try {
    const { migrations, inputs } = JSON.parse(readFileSync('data/data-manifest.json', 'utf8')).materializations.d1;
    for (const { path } of migrations) db.exec(readFileSync(path, 'utf8'));
    const packs = loadHistoricalSourcePacks(inputs.filter((path: string) => path.includes('/historical-spine-pack-3/')), {
      read: (path: string) => readFileSync(path, 'utf8'),
    } as never);
    materializeHistoricalSourcePacks(db, packs);
    indexHistoricalPassages(db);
    db.exec("INSERT INTO sections_fts(sections_fts) VALUES ('rebuild')");
    const { tools } = createCompositionRoot({ database: db });
    const reader = tools.find(tool => tool.name === 'classic_text_lookup')!;
    const sections = packs.flatMap(({ compiled }) => compiled.package.sections);
    expect(sections).toHaveLength(113);
    for (const { compiled } of packs) {
      const work = compiled.package.work.workId;
      for (const { sectionKey: ref, sourceOrdinal, content } of compiled.package.sections) {
        const result = await reader.handler({ work, ref });
        const characters = Array.from(content);
        expect(result).toMatchObject({ structuredContent: { passage: { passages: [{
          work, ref, ordinal: sourceOrdinal, characters: characters.length,
          text: characters.slice(0, 8192).join(''),
          sourceUri: `theologai://documents/${work}#section-${ref}`,
        }] } } });
      }
    }
    for (const probe of spinePack3) {
      await checkSpineSearch(probe, (name, args) => tools.find(tool => tool.name === name)!.handler(args));
    }
  } finally {
    db.close();
  }
});
