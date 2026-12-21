import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { it } from 'vitest';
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
    for (const probe of spinePack3) {
      await checkSpineSearch(probe, (name, args) => tools.find(tool => tool.name === name)!.handler(args));
    }
  } finally {
    db.close();
  }
});
