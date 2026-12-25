/**
 * Workers composition root.
 *
 * HTTP adapters and services that don't depend on D1 are cached at
 * module scope (once per isolate) so their LRU caches persist across
 * requests. D1-dependent objects are created per-request since the
 * D1 binding is only available inside the fetch handler.
 */

import type { Env } from '../../worker-env.js';

// D1 repositories
import { D1CrossReferenceRepository } from '../../adapters/d1/D1CrossReferenceRepository.js';
import { D1StrongsRepository } from '../../adapters/d1/D1StrongsRepository.js';
import { D1MorphologyRepository } from '../../adapters/d1/D1MorphologyRepository.js';
import { D1HistoricalDocumentRepository } from '../../adapters/d1/D1HistoricalDocumentRepository.js';
import { D1HistoricalHierarchyRepository } from '../../adapters/d1/D1HistoricalHierarchyRepository.js';
import { D1UbsParallelPassageRepository } from '../../adapters/d1/D1UbsParallelPassageRepository.js';
import { D1UbsSemanticEvidenceBundleRepository } from '../../adapters/d1/D1UbsSemanticEvidenceBundleRepository.js';

// Bible adapters (HTTP-based, Workers-compatible)
import { EsvAdapter } from '../../adapters/bible/EsvAdapter.js';
import { NetBibleAdapter } from '../../adapters/bible/NetBibleAdapter.js';
import { HelloAoAdapter } from '../../adapters/bible/HelloAoAdapter.js';

// Commentary adapters
import { HelloAoCommentaryAdapter } from '../../adapters/commentary/HelloAoCommentaryAdapter.js';
import { CcelSearchAdapter } from '../../adapters/commentary/CcelSearchAdapter.js';

// Services
import { BibleService } from '../../services/bible/BibleService.js';
import { CrossReferenceService } from '../../services/bible/CrossReferenceService.js';
import { createLegacyParallelLookup, ParallelPassageService } from '../../services/bible/ParallelPassageService.js';
import { CommentaryService } from '../../services/commentary/CommentaryService.js';
import { HistoricalDocumentService } from '../../services/historical/HistoricalDocumentService.js';
import { HistoricalHierarchyService } from '../../services/historical/HistoricalHierarchyService.js';
import { LocalPrimarySourceSearchProvider } from '../../services/historical/LocalPrimarySourceSearchProvider.js';
import { PrimarySourceSearchService } from '../../services/historical/PrimarySourceSearchService.js';
import { StrongsService } from '../../services/languages/StrongsService.js';
import { MorphologyService } from '../../services/languages/MorphologyService.js';
import { OriginalLanguageStudyService } from '../../services/languages/OriginalLanguageStudyService.js';
import { OriginalLanguageStudyV2Coordinator } from '../../services/languages/OriginalLanguageStudyV2Coordinator.js';
import { OriginalLanguageStudyV3Coordinator } from '../../services/languages/OriginalLanguageStudyV3Coordinator.js';
import { OriginalLanguageStudyV2ContextProvider } from '../../services/languages/OriginalLanguageStudyV2ContextProvider.js';
import { SourceAttestedParallelService } from '../../services/bible/SourceAttestedParallelService.js';

import { createToolRegistry } from '../toolRegistry.js';
import { bindPrimarySourceSearch, type PrimarySourceSearchBinding } from '../v2/primarySourceSearch.js';

// Donation
import { OnChainVerifier } from '../../adapters/donation/OnChainVerifier.js';
import { DonationService } from '../../services/donation/DonationService.js';

// Static data (imported as JSON module in Workers bundle)
import parallelPassagesData from '../../data/parallel-passages.json';

import type { ToolHandler } from '../../kernel/types.js';
import { readPrimarySourceFeatureFlags } from '../../kernel/featureFlags.js';
import { createWorkerCcelUpstreamCoordinator } from '../../http/worker/WorkerCcelUpstreamCoordinator.js';

export interface WorkerServices {
  bibleService: BibleService;
  commentaryService: CommentaryService;
  historicalService: HistoricalDocumentService;
  historicalHierarchyService: HistoricalHierarchyService;
  strongsService: StrongsService;
  sourceAttestedParallelService: SourceAttestedParallelService;
}

export interface WorkerCompositionRoot {
  tools: ToolHandler[];
  services: WorkerServices;
  primarySourceContract: ReturnType<typeof readPrimarySourceFeatureFlags>;
  primarySourceSearch: PrimarySourceSearchBinding;
}

// ── Module-scope singletons (created once per isolate) ──

const netAdapter = new NetBibleAdapter();
const helloaoAdapter = new HelloAoAdapter();
const helloaoCommentary = new HelloAoCommentaryAdapter();
// Cache/circuit state is isolate-scoped; the service gate prevents any call
// while the non-secret rollout flag is false.
const ccelSearchAdapter = new CcelSearchAdapter({
  enabled: true,
  telemetry: event => console.info(JSON.stringify(event)),
});

const commentaryService = new CommentaryService([helloaoCommentary]);
let legacyParallelLookup: ReturnType<typeof createLegacyParallelLookup> | undefined;

// ESV adapter + BibleService are lazy-initialized on first request
// because EsvAdapter needs env.ESV_API_KEY which isn't available at module scope.
// The cache is rebuilt if the request's non-secret ESV configuration state changes.
let _bibleService: BibleService | null = null;
let _bibleServiceEsvConfigured: boolean | null = null;

// Donation service is HTTP-only (no D1 dependency), safe to cache at module scope.
let _donationService: DonationService | null = null;

function getBibleService(env: Env): BibleService {
  const esvConfigured = Boolean(env.ESV_API_KEY);
  if (!_bibleService || _bibleServiceEsvConfigured !== esvConfigured) {
    const esvAdapter = new EsvAdapter(env.ESV_API_KEY);
    _bibleService = new BibleService([esvAdapter, netAdapter, helloaoAdapter]);
    _bibleServiceEsvConfigured = esvConfigured;
  }
  return _bibleService;
}

export function getDonationService(env: Env): DonationService {
  if (!_donationService) {
    const verifier = new OnChainVerifier({
      ethereum: env.ETH_RPC_URL,
      base: env.BASE_RPC_URL,
      radius: env.RADIUS_RPC_URL,
    });
    _donationService = new DonationService(verifier);
  }
  return _donationService;
}

// ── Per-request creation (D1-dependent) ──

// Repositories receive only single, read-only prepared statements. All user input is bound.
export function readOnlyCorpus(binding: Pick<D1Database, 'prepare'>): Pick<D1Database, 'prepare'> {
  return {
    prepare(sql) {
      if (!/^\s*(SELECT|WITH)\b/i.test(sql) || /;|\b(INSERT|DELETE|UPDATE|REPLACE)\b/i.test(sql)) {
        throw new Error('The Worker corpus is read-only');
      }
      return binding.prepare(sql);
    },
  };
}

export function createWorkerCompositionRoot(env: Env): WorkerCompositionRoot {
  const db = readOnlyCorpus(env.THEOLOGAI_DB);

  // D1 repositories (per-request — binding is per-request)
  const crossRefRepo = new D1CrossReferenceRepository(db);
  const strongsRepo = new D1StrongsRepository(db);
  const morphRepo = new D1MorphologyRepository(db);
  const historicalRepo = new D1HistoricalDocumentRepository(db);
  const historicalHierarchyRepo = new D1HistoricalHierarchyRepository(db);
  const sourceAttestedParallelRepo = new D1UbsParallelPassageRepository(db);
  const ubsSemanticEvidenceBundleRepo = new D1UbsSemanticEvidenceBundleRepository(db);

  // D1-dependent services (per-request)
  const crossRefService = new CrossReferenceService(crossRefRepo);
  const bibleService = getBibleService(env);
  const sourceAttestedParallelService = new SourceAttestedParallelService(sourceAttestedParallelRepo);
  // Only the indexes over bundled data span requests. The service owns each request's repositories.
  legacyParallelLookup ??= createLegacyParallelLookup(parallelPassagesData as Parameters<typeof createLegacyParallelLookup>[0]);
  const parallelService = new ParallelPassageService(
    crossRefRepo,
    bibleService,
    undefined, // no databasePath in Workers
    legacyParallelLookup,
    sourceAttestedParallelService,
  );
  const historicalService = new HistoricalDocumentService(historicalRepo);
  const historicalHierarchyService = new HistoricalHierarchyService(historicalHierarchyRepo);
  const primarySourceContract = readPrimarySourceFeatureFlags(env);
  const primarySourceSearchService = new PrimarySourceSearchService(
    new LocalPrimarySourceSearchProvider(historicalRepo, historicalHierarchyService),
    ccelSearchAdapter,
    primarySourceContract,
    primarySourceContract.liveCcelEnabled ? createWorkerCcelUpstreamCoordinator(env, primarySourceContract) : undefined,
  );
  const primarySourceSearch = bindPrimarySourceSearch(primarySourceSearchService, primarySourceContract);
  const strongsService = new StrongsService(strongsRepo, morphRepo);
  const morphService = new MorphologyService(morphRepo);
  const originalLanguageStudyService = new OriginalLanguageStudyService(morphRepo, strongsRepo);
  const evidenceCoordinator = new OriginalLanguageStudyV2Coordinator(
    new OriginalLanguageStudyV2ContextProvider(originalLanguageStudyService),
    ubsSemanticEvidenceBundleRepo,
  );
  const originalLanguageStudyCoordinator = new OriginalLanguageStudyV3Coordinator(evidenceCoordinator, strongsService);

  // Module-scope services (cached across requests)
  const donationService = getDonationService(env);

  // Tool handlers (per-request — hold D1-dependent services)
  const tools = createToolRegistry({
    bibleService,
    crossReferenceService: crossRefService,
    parallelPassageService: parallelService,
    commentaryService,
    historicalService,
    historicalHierarchyService,
    primarySourceSearchTool: primarySourceSearch.tool,
    strongsService,
    morphologyService: morphService,
    originalLanguageStudyCoordinator,
    donationService,
  });

  return {
    tools,
    services: { bibleService, commentaryService, historicalService, historicalHierarchyService, strongsService, sourceAttestedParallelService },
    primarySourceContract,
    primarySourceSearch,
  };
}
