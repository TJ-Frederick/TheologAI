/** Inclusive release limit for both local SQLite and the hosted D1 file. */
export const D1_CORPUS_CAPACITY_LIMIT_BYTES = 425 * 1024 * 1024;

/**
 * Internal handoff used only when the release-capacity audit owns the final
 * structured size decision. The verifier still runs every semantic check.
 */
export const VERIFY_DATABASE_DEFER_CAPACITY_FLAG = '--defer-capacity-to-release-report';
