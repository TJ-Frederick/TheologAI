import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSimpleD1 } from '../../../helpers/mockD1.js';

it('restricts corpus SQL to one read statement, including recursive queries', async () => {
  const { readOnlyCorpus } = await import('../../../../src/tools/worker/index.js');
  const prepare = vi.fn();
  const db = readOnlyCorpus({prepare});
  db.prepare('SELECT * FROM documents WHERE id = ?');
  db.prepare('WITH RECURSIVE chain AS (SELECT 1) SELECT * FROM chain');
  for (const sql of ['DELETE FROM documents', 'WITH t AS (SELECT 1) UPDATE documents SET id = 1',
    'SELECT 1; INSERT INTO documents VALUES (1)', 'PRAGMA writable_schema=1', 'REPLACE INTO documents VALUES (2)']) {
    expect(() => db.prepare(sql)).toThrow('read-only');
  }
  expect(prepare).toHaveBeenCalledTimes(2);
  expect(Object.keys(db)).toEqual(['prepare']);
});

const primarySourceMocks = vi.hoisted(() => ({
  search: vi.fn().mockResolvedValue({
    provider: 'ccel_live', status: 'no_results', searched: true, page: 1,
    hitCount: 0, hits: [], notices: [],
  }),
}));

// Mock all HTTP adapters and external services to avoid network calls
vi.mock('../../../../src/adapters/bible/EsvAdapter.js', () => ({
  EsvAdapter: vi.fn().mockImplementation(function (apiKey?: string) {
    return {
      supportedTranslations: ['ESV'],
      getPassage: vi.fn().mockResolvedValue({
        reference: 'John 3:16',
        translation: 'ESV',
        text: 'For God so loved the world.',
        citation: { source: 'ESV test adapter' },
      }),
      isConfigured: vi.fn().mockReturnValue(Boolean(apiKey)),
      getCopyright: vi.fn().mockReturnValue('ESV'),
    };
  }),
}));

vi.mock('../../../../src/adapters/bible/NetBibleAdapter.js', () => ({
  NetBibleAdapter: vi.fn().mockImplementation(function () {
    return {
      supportedTranslations: ['NET'],
      getPassage: vi.fn(),
      isConfigured: vi.fn().mockReturnValue(true),
      getCopyright: vi.fn().mockReturnValue('NET'),
    };
  }),
}));

vi.mock('../../../../src/adapters/bible/HelloAoAdapter.js', () => ({
  HelloAoAdapter: vi.fn().mockImplementation(function () {
    return {
      supportedTranslations: ['KJV', 'WEB', 'BSB', 'ASV', 'YLT', 'DBY'],
      getPassage: vi.fn(),
      isConfigured: vi.fn().mockReturnValue(true),
      getCopyright: vi.fn().mockReturnValue('Public Domain'),
    };
  }),
}));

vi.mock('../../../../src/adapters/commentary/HelloAoCommentaryAdapter.js', () => ({
  HelloAoCommentaryAdapter: vi.fn().mockImplementation(function () {
    return {
      getCommentary: vi.fn(),
    };
  }),
}));

vi.mock('../../../../src/adapters/commentary/CcelSearchAdapter.js', () => ({
  CcelSearchAdapter: vi.fn().mockImplementation(function () {
    return { search: primarySourceMocks.search };
  }),
}));

// Mock the JSON import
vi.mock('../../../../src/data/parallel-passages.json', () => ({
  default: { description: 'test fixture', version: '1', parallels: {} },
}));

import type { Env } from '../../../../src/worker-env.js';

const EXPECTED_TOOL_NAMES = [
  'bible_lookup',
  'bible_cross_references',
  'parallel_passages',
  'commentary_lookup',
  'classic_text_lookup',
  'historical_hierarchy_lookup',
  'primary_source_search',
  'original_language_lookup',
  'bible_verse_morphology',
  'original_language_study',
  'donation_config',
  'verify_donation',
];

function makeEnv(overrides: Record<string, unknown> = {}): Env {
  const namespace = {
    newUniqueId: () => undefined as never,
    idFromName: () => undefined as never,
    idFromString: () => undefined as never,
    get: () => undefined as never,
    getByName: () => undefined as never,
    jurisdiction: () => undefined as never,
  };
  return {
    THEOLOGAI_DB: createSimpleD1() as any,
    THEOLOGAI_RATE_LIMITER: {} as RateLimit,
    THEOLOGAI_CCEL_OPERATOR_AUTH_LIMITER: {} as RateLimit,
    CF_VERSION_METADATA: {} as WorkerVersionMetadata,
    THEOLOGAI_VERSION: '3.6.0',
    THEOLOGAI_ALLOWED_ORIGINS: 'https://theologai.xyz,https://theologai.pages.dev',
    THEOLOGAI_MAX_REQUEST_BYTES: '1048576',
    THEOLOGAI_REQUEST_LOGS: 'false',
    THEOLOGAI_EXPOSE_CCEL_DISCOVERY: 'false',
    THEOLOGAI_ENABLE_CCEL_LIVE_SEARCH: 'false',
    THEOLOGAI_ENABLE_CCEL_COORDINATOR: 'false',
    THEOLOGAI_CCEL_COORDINATOR: namespace,
    ESV_API_KEY: 'test-key',
    ...overrides,
  } as Env;
}

describe('createWorkerCompositionRoot', () => {
  let createWorkerCompositionRoot: typeof import('../../../../src/tools/worker/index.js').createWorkerCompositionRoot;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.resetModules();
    const mod = await import('../../../../src/tools/worker/index.js');
    createWorkerCompositionRoot = mod.createWorkerCompositionRoot;
  });

  describe('tool creation', () => {
    it('creates exactly 12 tools', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      expect(root.tools).toHaveLength(12);
    });

    it('creates tools with correct names', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      const names = root.tools.map(t => t.name);
      expect(names).toEqual(EXPECTED_TOOL_NAMES);
    });

    it('every tool has name, description, inputSchema, and handler', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      for (const tool of root.tools) {
        expect(tool.name).toBeDefined();
        expect(tool.description).toBeDefined();
        expect(tool.inputSchema).toBeDefined();
        expect(tool.handler).toBeTypeOf('function');
      }
    });

    it('every advertised tool schema rejects unknown arguments', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      for (const tool of root.tools) {
        expect(tool.inputSchema.additionalProperties, tool.name).toBe(false);
      }
    });

    it('wires original_language_study to the active closed v3 schema', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      const tool = root.tools.find(candidate => candidate.name === 'original_language_study');
      expect(tool?.inputSchema).toMatchObject({
        additionalProperties: false,
        properties: {
          depth: { enum: ['beginner', 'intermediate', 'technical'] },
          cursor: { maxLength: 12 * 1024 },
        },
      });
      expect(tool?.outputSchema).toMatchObject({
        oneOf: expect.arrayContaining([
          expect.objectContaining({ properties: expect.objectContaining({ schemaVersion: { const: '3' } }) }),
        ]),
      });
    });

    it('every tool has readOnlyHint annotation', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      for (const tool of root.tools) {
        expect(tool.annotations).toMatchObject({
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          ...(tool.name === 'primary_source_search' ? { openWorldHint: false } : {}),
        });
      }
    });
  });

  describe('primary-source public provider contract', () => {
    it('keeps the production-default contract at v6 with CCEL unadvertised', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      expect(root.primarySourceContract).toEqual({
        exposeCcelDiscovery: false,
        ccelLiveSearch: false,
        ccelCoordinator: false,
        contractVersion: '6',
        liveCcelEnabled: false,
      });
      const tool = root.tools.find(candidate => candidate.name === 'primary_source_search')!;
      const item = (tool.inputSchema.properties?.queries as any).items;
      expect(item.properties.providers).toMatchObject({ maxItems: 1, items: { enum: ['local'] } });
      expect(item.properties.author.description).toContain('separate query-plan items');
      expect(item.properties.page.description).toContain('only page 1');
    });

    it('exposes preview v7 while adapter and Durable Object lookup remain unreachable at 100', async () => {
      const getByName = vi.fn();
      const root = createWorkerCompositionRoot(makeEnv({
        THEOLOGAI_EXPOSE_CCEL_DISCOVERY: 'true',
        THEOLOGAI_ENABLE_CCEL_LIVE_SEARCH: 'false',
        THEOLOGAI_ENABLE_CCEL_COORDINATOR: 'false',
        THEOLOGAI_CCEL_COORDINATOR: { getByName } as any,
      }));
      expect(root.primarySourceContract).toMatchObject({ contractVersion: '7', liveCcelEnabled: false });
      const tool = root.tools.find(candidate => candidate.name === 'primary_source_search')!;
      expect(tool.outputSchema?.properties?.schemaVersion).toEqual({ const: '7' });
      expect(tool.annotations?.openWorldHint).toBe(true);
      await tool.handler({ queries: [{ id: 'remote', text: 'grace', searchDepth: 'expanded' }] });
      // Fetch is owned by the adapter. Proving the adapter and namespace lookup
      // are untouched also proves no upstream fetch can begin in this state.
      expect(primarySourceMocks.search).not.toHaveBeenCalled();
      expect(getByName).not.toHaveBeenCalled();
    });

    it('selects the dormant v8 contract identically in Worker composition without enabling CCEL', async () => {
      const getByName = vi.fn();
      const root = createWorkerCompositionRoot(makeEnv({
        THEOLOGAI_EXPOSE_CCEL_DISCOVERY: 'true',
        THEOLOGAI_ENABLE_PRIMARY_SOURCE_RESEARCH_V8: 'true',
        THEOLOGAI_ENABLE_CCEL_LIVE_SEARCH: 'false',
        THEOLOGAI_ENABLE_CCEL_COORDINATOR: 'false',
        THEOLOGAI_CCEL_COORDINATOR: { getByName } as any,
      }));
      expect(root.primarySourceContract).toMatchObject({ contractVersion: '8', liveCcelEnabled: false });
      const tool = root.tools.find(candidate => candidate.name === 'primary_source_search')!;
      expect(tool.outputSchema?.properties?.schemaVersion).toEqual({ const: '8' });
      await tool.handler({
        queries: [{
          id: 'retry', text: 'grace', searchDepth: 'expanded',
          expansionBasis: { reason: 'no_results' },
        }],
      });
      expect(primarySourceMocks.search).not.toHaveBeenCalled();
      expect(getByName).not.toHaveBeenCalled();
    });

    it('does not expose the live adapter even when its future rollout flag is true', async () => {
      const root = createWorkerCompositionRoot(makeEnv({ THEOLOGAI_ENABLE_CCEL_LIVE_SEARCH: 'true' }));
      const tool = root.tools.find(candidate => candidate.name === 'primary_source_search')!;
      await tool.handler({ queries: [{ id: 'local', text: 'grace', providers: ['local'] }] });
      expect(primarySourceMocks.search).not.toHaveBeenCalled();
    });

    it.each([
      [false, false, false], [false, false, true], [false, true, false], [false, true, true],
      [true, false, false], [true, false, true], [true, true, false],
    ])('keeps CCEL unreachable unless all three gates are true (%s,%s,%s)', async (exposure, live, coordinator) => {
      const getByName = vi.fn();
      const root = createWorkerCompositionRoot(makeEnv({
        THEOLOGAI_EXPOSE_CCEL_DISCOVERY: exposure ? 'true' : 'false',
        THEOLOGAI_ENABLE_CCEL_LIVE_SEARCH: live ? 'true' : 'false',
        THEOLOGAI_ENABLE_CCEL_COORDINATOR: coordinator ? 'true' : 'false',
        THEOLOGAI_CCEL_COORDINATOR: { getByName } as any,
      }));
      const tool = root.tools.find(candidate => candidate.name === 'primary_source_search')!;
      await tool.handler({ queries: [{ id: 'remote', text: 'grace', searchDepth: 'expanded' }] });
      expect(primarySourceMocks.search).not.toHaveBeenCalled();
      expect(getByName).not.toHaveBeenCalled();
    });

    it('passes the coordinator to the shared adapter only for the 111 gate state', async () => {
      const getByName = vi.fn();
      const root = createWorkerCompositionRoot(makeEnv({
        THEOLOGAI_EXPOSE_CCEL_DISCOVERY: 'true',
        THEOLOGAI_ENABLE_CCEL_LIVE_SEARCH: 'true',
        THEOLOGAI_ENABLE_CCEL_COORDINATOR: 'true',
        THEOLOGAI_CCEL_COORDINATOR: { getByName } as any,
      }));
      const tool = root.tools.find(candidate => candidate.name === 'primary_source_search')!;
      await tool.handler({ queries: [{ id: 'remote', text: 'grace', searchDepth: 'expanded' }] });
      expect(primarySourceMocks.search).toHaveBeenCalledOnce();
      expect(primarySourceMocks.search.mock.calls[0]?.[1]).toBeDefined();
      // The adapter mock does not invoke the coordinator, proving composition
      // itself never instantiates the named object.
      expect(getByName).not.toHaveBeenCalled();
    });

    it.each([
      { startYear: 500 },
      { endYear: 1500 },
      { startYear: 500, endYear: 1500 },
    ])('keeps catalog date filters while omitting them from the expanded request (%o)', async dateBounds => {
      const getByName = vi.fn();
      const root = createWorkerCompositionRoot(makeEnv({
        THEOLOGAI_EXPOSE_CCEL_DISCOVERY: 'true',
        THEOLOGAI_ENABLE_CCEL_LIVE_SEARCH: 'true',
        THEOLOGAI_ENABLE_CCEL_COORDINATOR: 'true',
        THEOLOGAI_CCEL_COORDINATOR: { getByName } as any,
      }));
      const tool = root.tools.find(candidate => candidate.name === 'primary_source_search')!;

      const result = await tool.handler({
        queries: [{ id: 'remote', text: 'grace', searchDepth: 'expanded', ...dateBounds }],
      });

      expect(result.structuredContent).toMatchObject({
        queries: [{ providers: [
          { provider: 'local' },
          { provider: 'ccel_live', status: 'no_results', searched: true },
        ] }],
      });
      expect(primarySourceMocks.search).toHaveBeenCalledOnce();
      expect(primarySourceMocks.search.mock.calls[0]?.[0]).toMatchObject({ page: 1 });
      expect(primarySourceMocks.search.mock.calls[0]?.[0]).not.toHaveProperty('startYear');
      expect(primarySourceMocks.search.mock.calls[0]?.[0]).not.toHaveProperty('endYear');
      expect(getByName).not.toHaveBeenCalled();
    });
  });

  describe('service exposure', () => {
    it('exposes bibleService on services', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      expect(root.services.bibleService).toBeDefined();
    });

    it('keeps all eight translation routes, including ESV, in the Worker composition root', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      expect(root.services.bibleService.getSupportedTranslations().sort()).toEqual([
        'ASV', 'BSB', 'DBY', 'ESV', 'KJV', 'NET', 'WEB', 'YLT',
      ]);
    });

    it('exposes commentaryService on services', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      expect(root.services.commentaryService).toBeDefined();
    });

    it('exposes historicalService on services', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      expect(root.services.historicalService).toBeDefined();
    });

    it('exposes strongsService on services', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      expect(root.services.strongsService).toBeDefined();
    });

    it('exposes the internal D1-backed source-attested parallel service with the twelve-tool registry', () => {
      const root = createWorkerCompositionRoot(makeEnv());
      expect(root.services.sourceAttestedParallelService).toBeDefined();
      expect(root.tools).toHaveLength(12);
    });
  });

  describe('per-request vs cached singletons', () => {
    it('creates fresh tool arrays per call', () => {
      const env = makeEnv();
      const root1 = createWorkerCompositionRoot(env);
      const root2 = createWorkerCompositionRoot(env);
      expect(root1.tools).not.toBe(root2.tools);
    });

    it('caches BibleService across calls (lazy singleton)', () => {
      const env = makeEnv();
      const root1 = createWorkerCompositionRoot(env);
      const root2 = createWorkerCompositionRoot(env);
      expect(root1.services.bibleService).toBe(root2.services.bibleService);
    });

    it('rebuilds BibleService when ESV changes from unconfigured to configured', async () => {
      const secretlessRoot = createWorkerCompositionRoot(makeEnv({ ESV_API_KEY: undefined }));
      await expect(secretlessRoot.services.bibleService.lookup({
        reference: 'John 3:16',
        translation: 'ESV',
      })).rejects.toThrow('ESV adapter is not configured');

      const configuredRoot = createWorkerCompositionRoot(makeEnv({ ESV_API_KEY: 'test-key' }));
      await expect(configuredRoot.services.bibleService.lookup({
        reference: 'John 3:16',
        translation: 'ESV',
      })).resolves.toMatchObject({ translation: 'ESV', reference: 'John 3:16' });
      expect(configuredRoot.services.bibleService).not.toBe(secretlessRoot.services.bibleService);
    });

    it('rebuilds BibleService when ESV changes from configured to unconfigured', async () => {
      const configuredRoot = createWorkerCompositionRoot(makeEnv({ ESV_API_KEY: 'test-key' }));
      await expect(configuredRoot.services.bibleService.lookup({
        reference: 'John 3:16',
        translation: 'ESV',
      })).resolves.toMatchObject({ translation: 'ESV' });

      const secretlessRoot = createWorkerCompositionRoot(makeEnv({ ESV_API_KEY: undefined }));
      await expect(secretlessRoot.services.bibleService.lookup({
        reference: 'John 3:16',
        translation: 'ESV',
      })).rejects.toThrow('ESV adapter is not configured');
      expect(secretlessRoot.services.bibleService).not.toBe(configuredRoot.services.bibleService);
    });

    it('caches commentaryService at module scope (singleton)', () => {
      const env = makeEnv();
      const root1 = createWorkerCompositionRoot(env);
      const root2 = createWorkerCompositionRoot(env);
      expect(root1.services.commentaryService).toBe(root2.services.commentaryService);
    });
  });
});
