import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { expect, it } from 'vitest';
import { createCompositionRoot } from '../../../src/tools/v2/index.js';
import { loadHistoricalSourcePacks, materializeHistoricalSourcePacks } from '../../../scripts/historical-source-packs.js';
import { indexHistoricalPassages } from '../../../scripts/index-historical-passages.js';
import { checkPassageWindows, checkSpineSearch, spinePack3 } from '../../fixtures/spinePack3.js';

it('resolves each pack 3 search through the Node tools on the materialized editions', async () => {
  const db = new Database(':memory:');
  try {
    const { migrations, inputs } = JSON.parse(readFileSync('data/data-manifest.json', 'utf8')).materializations.d1;
    for (const { path } of migrations) db.exec(readFileSync(path, 'utf8'));
    const packs = loadHistoricalSourcePacks(inputs.filter((path: string) => path.includes('/historical-spine-pack-3/')), {
      read: (path: string) => readFileSync(path, 'utf8'),
    } as never);
    materializeHistoricalSourcePacks(db, packs);
    db.prepare("INSERT INTO theologai_metadata VALUES ('corpus_manifest_sha256', ?)").run('f'.repeat(64));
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

it('continues scoped historical passages on SQLite', async () => {
  const db = new Database(':memory:');
  try {
    const { migrations } = JSON.parse(readFileSync('data/data-manifest.json', 'utf8')).materializations.d1;
    for (const { path } of migrations) db.exec(readFileSync(path, 'utf8'));
    const reader = createCompositionRoot({ database: db }).tools.find(tool => tool.name === 'classic_text_lookup')!;
    await checkPassageWindows(async (sql, ...args) => { db.prepare(sql).run(...args); }, args => reader.handler(args));
  } finally { db.close(); }
});

it.runIf(!!process.env.THEOLOGAI_TEST_DATABASE_PATH)('reassembles every oversized corpus span including hierarchy and legacy numeric refs', async () => {
  const db = new Database(process.env.THEOLOGAI_TEST_DATABASE_PATH!, { readonly: true, fileMustExist: true });
  try {
    const { services, tools } = createCompositionRoot({ database: db });
    const long = db.prepare(`SELECT work, ref, substr(coalesce(d.content,b.content),p.start_character,p.characters) AS expected
      FROM historical_passages p LEFT JOIN document_sections d ON d.id=p.section_id
      LEFT JOIN historical_edition_hierarchy_bodies b ON b.hierarchy_id=p.hierarchy_id AND b.body_key=p.body_key
      WHERE p.characters > 8192`).all() as { work: string; ref: string; expected: string }[];
    expect(long.length).toBeGreaterThan(0);
    for (const { work, ref, expected } of long) {
      const service = services.historicalService;
      const first = await service.readPassage(work, ref, 1);
      let row = first.passages.find(p => p.ref === ref)!;
      let text = row.text;
      while (row.nextOffset !== undefined) {
        const page = await service.readPassage(work, ref, 1, row.nextOffset, row.revision);
        expect(page.passages).toHaveLength(1);
        row = page.passages[0]!;
        text += row.text;
      }
      expect(text).toBe(expected);
    }
    const reader = tools.find(tool => tool.name === 'classic_text_lookup')!;
    for (const [scripture, work] of [['Romans 5:12', 'summa-theologiae'], ['Romans 4:5', 'wesley-standard-sermons']]) {
      const result = await reader.handler({ scripture, work });
      expect(result).toMatchObject({ structuredContent: { catena: { hits: expect.arrayContaining([expect.objectContaining({ work })]) } } });
    }
  } finally { db.close(); }
});
