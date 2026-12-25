/**
 * Provider-neutral contracts for bounded primary-source discovery.
 *
 * This slice deliberately contains search contracts only. It does not add an
 * MCP tool or a fetch/batch orchestration service.
 */

export const CCEL_COMPOSITION_DATE_NOTICE = 'CCEL discovery was not composition-date filtered; its results cannot establish membership in a requested historical period.';

/**
 * Legacy hosted documents predate the per-edition provenance compiler. This
 * intentionally says only what the server has established: it does not turn
 * public-domain underlying works into claims about their transcription,
 * edition, or redistribution permission.
 */
export const LOCAL_EDITION_READINESS = Object.freeze({
  foundation: 'edition-provenance-foundation.v1',
  editionIdentity: 'not_established',
  provenance: 'incomplete',
  exactArtifactRights: 'not_established_by_this_contract',
} as const);

/** URL-free readiness facts for a reviewed normalized-text source pack. */
export interface ReviewedSourcePackEditionReadiness {
  foundation: 'edition-provenance-foundation.v1';
  editionIdentity: 'established';
  provenance: 'verified' | 'verified_with_uncertainty';
  exactArtifactRights: 'not_claimed_for_scan_artifacts';
  normalizedTextRights: 'no_known_conflict';
}

export type LocalEditionReadiness = typeof LOCAL_EDITION_READINESS | ReviewedSourcePackEditionReadiness;

export function localEditionReadiness(
  edition: { foundation: 'edition-provenance-foundation.v1'; provenance: { status: 'verified' | 'verified_with_uncertainty' } } | undefined,
): LocalEditionReadiness {
  return edition
    ? {
        foundation: edition.foundation,
        editionIdentity: 'established',
        provenance: edition.provenance.status,
        exactArtifactRights: 'not_claimed_for_scan_artifacts',
        normalizedTextRights: 'no_known_conflict',
      }
    : LOCAL_EDITION_READINESS;
}

/** Structural guard for a result that may cross an untyped provider boundary. */
export function isLocalEditionReadiness(value: unknown): value is LocalEditionReadiness {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const readiness = value as Record<string, unknown>;
  if (readiness.foundation !== 'edition-provenance-foundation.v1') return false;
  if (readiness.editionIdentity === 'not_established') {
    return readiness.provenance === 'incomplete'
      && readiness.exactArtifactRights === 'not_established_by_this_contract'
      && Object.keys(readiness).length === 4;
  }
  return readiness.editionIdentity === 'established'
    && (readiness.provenance === 'verified' || readiness.provenance === 'verified_with_uncertainty')
    && readiness.exactArtifactRights === 'not_claimed_for_scan_artifacts'
    && readiness.normalizedTextRights === 'no_known_conflict'
    && Object.keys(readiness).length === 5;
}

/** Provider search results are not reviewed editions or local corpus claims. */
export const EXTERNAL_EDITION_READINESS = Object.freeze({
  editionIdentity: 'provider_unreviewed',
  provenance: 'provider_unreviewed',
  exactArtifactRights: 'not_determined',
} as const);

/**
 * Search execution is server-observable.  Resource reads and intentional
 * deferrals happen in the MCP host after this tool response, so they belong in
 * the host's final research ledger rather than being guessed here.
 */
export const PRIMARY_SOURCE_COVERAGE_POLICY = Object.freeze({
  searched: 'server_observed_provider_execution',
  read: 'host_observed_successful_exact_resource_or_page_read',
  deferred: 'host_recorded_intentional_deferral',
  notSearched: 'server_observed_provider_non_execution',
} as const);

export type PrimarySourceSearchMatch = 'all_terms' | 'phrase';
export type PrimarySourceSelection = 'relevance' | 'work_diversity';

export type PrimarySourceRequestedProvider = 'local' | 'ccel';

export type PrimarySourceProvider = 'local' | 'ccel_live';

export type PrimarySourceProviderStatus =
  | 'ok'
  | 'no_results'
  | 'unavailable'
  | 'disabled'
  | 'rate_limited'
  | 'interface_changed'
  | 'catalog_miss'
  | 'unsupported_filter';

export interface PrimarySourceSearchQuery {
  text: string;
  match?: PrimarySourceSearchMatch;
  author?: string;
  work?: string;
  startYear?: number;
  endYear?: number;
  page?: number;
  limit?: number;
  selection?: PrimarySourceSelection;
  /** Discovery contracts only: curated catalog first, with optional bounded expansion. */
  searchDepth?: 'standard' | 'expanded';
  /** Discovery contracts only; valid only with searchDepth: expanded. */
  expandedLimit?: number;
  /** Candidate v8 only: host-observed basis for one conditional expanded retry. */
  expansionBasis?: PrimarySourceExpansionBasis;
}

export type PrimarySourceExpansionBasis =
  | { reason: 'catalog_miss' }
  | { reason: 'no_results' }
  | { reason: 'insufficient_diversity'; minimumDistinctWorks: number; observedDistinctWorks: number };

export interface CcelSectionLocator {
  kind: 'ccel_section';
  /** Canonical exact-section URL; provider tracking query/hash values are never retained. */
  url: string;
  work: string;
  section: string;
}

export interface LocalSectionLocator {
  kind: 'local_section';
  url: string;
  documentId: string;
  /** Canonical Transform-8 public identity, never the storage/legacy id. */
  sectionKey: string;
  sourceOrdinal: number;
}

export interface LocalNodeLocator {
  kind: 'local_node';
  url: string;
  documentId: string;
  nodeKey: string;
}

export type PrimarySourceLocator = CcelSectionLocator | LocalSectionLocator | LocalNodeLocator;

interface PrimarySourceSearchHitBase {
  title: string;
  author?: string;
  sectionLabel?: string;
  snippet: string;
  rankWithinProvider: number;
  page: number;
  /** Search snippets are discovery metadata, never fetched evidence. */
  snippetOnly: true;
  attribution: string;
  /** Reviewed catalog metadata. Absence means unknown, not that the work has no type/date. */
  documentType?: string;
  documentDate?: string;
  creators?: Array<{ name: string; role: 'author' | 'issuing_body' | 'drafting_body' | 'revising_body' | 'compiler' }>;
  metadataStatus?: 'reviewed' | 'anonymous' | 'collective' | 'unknown';
  /** Stable IDs into the checked-in historical metadata provenance manifest. */
  metadataProvenanceIds?: string[];
}

export interface PrimarySourceCatalogScope {
  status: 'matched' | 'catalog_miss' | 'metadata_incomplete';
  requested: { work?: string; author?: string; startYear?: number; endYear?: number };
  eligibleDocumentCount: number;
  eligibleDocuments: Array<{
    id: string;
    title: string;
    metadataStatus: 'reviewed' | 'anonymous' | 'collective' | 'unknown';
    /** Omitted only by an older provider contract; current local provider always sets it. */
    editionReadiness?: LocalEditionReadiness;
  }>;
  eligibleDocumentsTruncated: boolean;
}

export interface LocalPrimarySourceSearchHit extends PrimarySourceSearchHitBase {
  provider: 'local';
  locator: LocalSectionLocator | LocalNodeLocator;
  /** Exact UTF-8 byte size of the corresponding MCP resource representation. */
  resourceSizeBytes?: number;
  /** Current local provider always supplies a URL-free readiness summary. */
  editionReadiness?: LocalEditionReadiness;
}

export interface CcelPrimarySourceSearchHit extends PrimarySourceSearchHitBase {
  provider: 'ccel_live';
  locator: CcelSectionLocator;
}

export type PrimarySourceSearchHit = LocalPrimarySourceSearchHit | CcelPrimarySourceSearchHit;

export interface PrimarySourceSearchPlanQuery extends PrimarySourceSearchQuery {
  id: string;
  providers: PrimarySourceRequestedProvider[];
}

export type PrimarySourcePlanHit = PrimarySourceSearchHit & {
  queryId: string;
};

export interface PrimarySourcePlanProviderResult extends Omit<PrimarySourceProviderResult, 'hits' | 'resultWindow'> {
  hits: PrimarySourcePlanHit[];
  resultWindow: PrimarySourceResultWindow;
}

export interface PrimarySourcePlanQueryResult {
  id: string;
  normalizedMode: PrimarySourceSearchMatch;
  normalizedSelection: PrimarySourceSelection;
  providers: PrimarySourcePlanProviderResult[];
  /** Candidate v8 only; omitted from the deployed v6/v7 contracts. */
  expansionDecision?: PrimarySourceExpansionDecision;
}

export type PrimarySourceExpansionDecision =
  | {
      requested: false;
      triggered: false;
      reason: 'not_requested';
      localDistinctWorkCount: number;
    }
  | {
      requested: true;
      triggered: false;
      reason: 'basis_not_confirmed' | 'local_search_unavailable' | 'local_coverage_uncertain' | 'local_result_invalid';
      localDistinctWorkCount: number;
      basis: PrimarySourceExpansionBasis;
    }
  | {
      requested: true;
      triggered: true;
      reason: 'catalog_miss';
      localDistinctWorkCount: number;
      basis: { reason: 'catalog_miss' };
    }
  | {
      requested: true;
      triggered: true;
      reason: 'no_results';
      localDistinctWorkCount: number;
      basis: { reason: 'no_results' };
    }
  | {
      requested: true;
      triggered: true;
      reason: 'insufficient_diversity';
      localDistinctWorkCount: number;
      basis: Extract<PrimarySourceExpansionBasis, { reason: 'insufficient_diversity' }>;
    };

export interface PrimarySourceResultWindow {
  returnedHitCount: number;
  additionalMatchStatus: 'additional_match_observed' | 'no_additional_match_observed' | 'not_evaluated';
}

export interface PrimarySourceSearchCoverage {
  localAttempted: boolean;
  localStatus?: PrimarySourceProviderStatus;
  localHitCount: number;
  ccelAttempted: boolean;
  ccelStatus?: PrimarySourceProviderStatus;
  ccelHitCount: number;
  notices: string[];
  /** Facts known at tool-return time; no future resource read is inferred. */
  serverObserved?: {
    searched: Array<{
      queryId: string;
      provider: PrimarySourceProvider;
      status: PrimarySourceProviderStatus;
      returnedHitCount: number;
    }>;
    notSearched: Array<{
      queryId: string;
      provider: PrimarySourceProvider;
      status: PrimarySourceProviderStatus;
    }>;
  };
}

export interface PrimarySourceSearchPlanResult {
  planStatus: 'complete' | 'partial' | 'unavailable';
  queries: PrimarySourcePlanQueryResult[];
  coverage: PrimarySourceSearchCoverage;
}

export const LOCAL_PRIMARY_SOURCE_ATTRIBUTION = 'TheologAI local historical-document collection';

export interface PrimarySourceProviderResult {
  provider: PrimarySourceProvider;
  status: PrimarySourceProviderStatus;
  searched: boolean;
  page: number;
  hitCount: number;
  /** Added by local lookahead; the plan service normalizes dormant providers to not_evaluated. */
  resultWindow?: PrimarySourceResultWindow;
  hits: PrimarySourceSearchHit[];
  notices: string[];
  /** Honest bounded wait guidance, present only for a rate-limited live CCEL provider. */
  retryAfterSeconds?: number;
  scope?: PrimarySourceCatalogScope;
}
