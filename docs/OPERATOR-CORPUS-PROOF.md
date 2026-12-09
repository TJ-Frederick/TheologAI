# Complete operator corpus proof

Start with the [deployment procedure](ci-reliability/SIMPLER-DEPLOYMENT-PLAN.md).
Use the following checklist for each separately authorized preview or production
operation. Prior authorizations, spending and incomplete attempts remain in their
original records.

## Promoting a shared D1

A new corpus needs the full preview proof below. For an already verified preview database, keep the original sanitized `corpus-readiness.json` as `release/verified-corpus.json`. Verify its bytes against the successful protected run's native artifact and record the run, artifact ID, archive digest, receipt digest and D1 UUID in `release/serving.json`. Review these together. The December 4 receipt comes from [preview run 47453232940](https://github.com/TJ-Frederick/TheologAI/actions/runs/47453232940).

Use a new `reuse-verified-corpus` preview grant only after the owner confirms uninterrupted custody since that proof, including no unaccounted writes, restores or imports. Reserve 10,000 reads and zero diagnostics or writes. The protected job compares the original table and foreign key digests to the current source, checks the live catalog, ledger and corpus markers, and reconciles unsampled write counts from the original UTC day. It requires exactly the four witnessed diagnostics that day and zero later writes. The metadata-only production grant and this read-only preview grant both skip the local integrity helper. Stop on missing evidence or a mismatch. A new full proof requires its own authorization.

Keep other writers paused until production acceptance. Keep preview fixed during promotion. The current grants, exact application tree, live controls, and protected approvals apply to this deployment only.

Dispatch **Deploy Production** with the successful preview run immediately after merging the exact tree. Complete the separate production grant draft with scope `promote-verified-preview`. This grant confirms uninterrupted custody. Use the accepted preview assignment, the current production predecessor and the same ledger digest. Set the proof read reservation, hard read cap, write cap and diagnostic commands to zero. Include at least the preview admission totals plus its approved verification and live reservations and any approved diagnostics in the daily account floors. Include intervening traffic and any other outstanding reservations. Reserve production live checks separately.

Approve the protected production job after admission. It uses the original proof and journal from the pinned preview artifact. The local integrity helper runs only for full proofs. At cutover at least 15 minutes must remain on both challenges and the one-hour freshness limit from preview proof completion. A changed counter, expired proof, lost custody or mismatched assignment stops promotion. Reconcile before requesting another operation.

## Prepare before approving the protected job

1. Check out the exact source commit in an independent clean clone with complete
   history. Use Node from the protected base's `.nvmrc`. Install that base's
   `.github/release-toolchain/package.json` and lockfile into a separate prefix
   following the existing release action. Only the approved SQLite native build
   runs install code. Link the checkout's `node_modules` to that prefix.
   [Release action](../.github/actions/release-toolchain/action.yml)
2. Use the waiting GitHub run's source artifact and reported plan SHA-256. For
   preview, download `corpus-source-RUN_ID-attempt-1` from **PR Checks**. For
   production, download `corpus-source-production-RUN_ID` from **Deploy Production**.
   Keep the artifact outside the checkout. It contains `plan.json` and
   `source.db`.
3. Open the waiting authorization job's live step log and copy its **Operator
   grant draft**. The finished job summary retains the same JSON. The draft
   fills in the run, repository, source, tree, base, plan hash and intended
   database. Replace every `null` using the reviewed operation. Supply both
   current serving assignments, the approved migration ledger digest, a unique
   `operation-…` ID shared by `authorizationId` and `ledgerId`, the UTC window,
   caps, same-day account holds and affirmative custody decisions. The zero
   counters describe the new operation. Include outstanding same-day holds in
   the account floors.

   Submit the completed JSON as `operator_authorization_json` in **PR Checks
   → Run workflow** at the exact preview source branch or production main.
   Keep the exact submitted JSON locally. Reserve the full 90 minutes from
   challenge creation within the same UTC day and the approved window. The
   retained production proof spent about 32 minutes on the read phase. The
   balance also covers authorization handoff, validation, cutover and live
   checks. Use the approved proof reserve within the source plan maximum and
   the 4,600,000-read daily operating ceiling. An owner grant may set a lower
   ceiling. Include expected live traffic through the UTC reset in the allowance.

For `reuse-verified-corpus` and `promote-verified-preview`, approve the protected
job after GitHub admits the grant. The workflow performs the checks directly.

### Local helper for full verification only

Use the existing authenticated GitHub owner session and the existing
Wrangler OAuth grant. Supply the grant to the process as
`CLOUDFLARE_API_TOKEN` through the approved local credential supply.
The helper holds it in memory and excludes it from GitHub commands. Create
a private directory for this operation's evidence and ledger.

From the prepared checkout, start this command **before** approving the job.
`OWNER_AUTHORIZATION_JSON` is the path to the exact JSON submitted in step 3.
`SOURCE_DIRECTORY` contains the two files from step 2.
`EVIDENCE_DIRECTORY` is a new private directory owned by the operator.

```bash
THEOLOGAI_OPERATOR_AUTH_CONFIRMED=existing-wrangler-oauth \
  "$PINNED_NODE" --import tsx scripts/operator-proof-once.ts \
  "$OWNER_AUTHORIZATION_JSON" "$SOURCE_DIRECTORY" "$EVIDENCE_DIRECTORY"
```

Approve the protected job when the helper reports that it is waiting.
It checks the prepared database before waiting, accepts only the exact run's
native challenge and verifies its ZIP digest and owner scope. The existing
operator proof authenticates live authority, creates and consumes the original
ledger, checks authority before each of the four integrity commands and submits
only the sanitized envelope in `operator_proof_json` on the approved branch.
The protected job verifies the receipt and performs the complete read with its
existing read-only token.

The four local commands and their terminal control checks must finish within
50 seconds of the **earlier** protected inventory or usage observation, which
precedes challenge publication. The pre-staged helper removes the manual
download and launch from that interval. The earlier successful handoff
finished 35.348 seconds after challenge creation. GitHub and D1 latency still
consume the remaining time. [Earlier measurement](ci-reliability/PRODUCTION-COMPLETE-2026-11-03.md)

Keep the challenge, ledger, journals, envelope and workflow artifacts. A stale
challenge or uncertain diagnostic leaves the existing reservation in force.
If envelope submission has an unknown outcome, check the workflow history
before taking further action. The helper makes one submission attempt and
leaves the envelope available for reconciliation.

After the physical check passes, a D1 HTTP 429 with provider code 7429 on
a schema read or a page of corpus data can be recovered in the same process.
The verifier reserves the uncertain reads, waits for the numeric `Retry-After`
(or 300 seconds if absent), rechecks authority, custody, assignments and
budget, then repeats the identical read. One retry is available across the
entire proof. Only schema reads can also recover from a transport timeout,
connection failure or HTTP 502, 503 or 504.
The complete canonical scan and independent closing checks still run. A lost
process or a diagnostic write with an unknown outcome requires reconciliation
before any further operation.

## Historical PR #170 authorization and completed evidence

Everything below is dated historical evidence. Its completed allowance, continuations and
waivers cannot authorize successor challenges or provide new budget.

### PR #170: existing operator access for complete corpus verification

**Completed release:** SEC-01–05 resolved in production in PR #170 / run 41256928054. SEC-06 stays open/paused; corpus activation and broader process work remain deferred. See [findings](SECURITY-REVIEW-2026-10-22.md), [completion](security/SEC01-05-PRODUCTION-COMPLETE-2026-11-01.md) and [current assignment](CURRENT-RELEASE.md). Dated failure/approval text below is historical and authorizes no new run.

The deployment credential has D1 Read; direct HTTP FTS integrity INSERTs require
D1 Edit. Keep its permissions unchanged. Use the existing operator OAuth grant
locally for exactly four rank-1 integrity commands. The protected job uses its
existing D1 Read token for the complete read proof and account-quota observations. No seed, migration, rebuild, binding, account or billing change occurs.

The protected preview stage reuses the former diagnostic stage's environment,
GitHub permissions and shared preview mutation lock. It admits only PR #170's
current source after every normal CI job and source artifact passes. After
approval it issues a random challenge bound to the source, tree, plan, base,
run/attempt, target, cumulative authorization and 90-minute same-UTC-day window.
Prepare the local isolated release toolchain and source artifacts before approval.

Run `scripts/operator-corpus-proof.ts run` from a clean checkout of that exact
source, using the separately locked release toolchain. Obtain the existing
Wrangler OAuth credential only after installation; keep it in process memory.
Supply the exact `operatorApproval(challenge)` and the **same persistent local
ledger** for every attempt. Never create a replacement ledger to reset limits.
The protected challenge includes a fresh unsampled quota observation and unchanged
controls. The operator accepts it only within 50 seconds and completes the four
allowlisted integrity commands within that admission interval, with live authority
checked before each command. The operator never calls GraphQL or scans data.
The protected job then executes every complete-cell, raw schema/ledger, local FK
witness and physical-integrity read. Its proof producer consumes the four exact
operator-attested results without sending any INSERT to the read token. The
reservation excludes other data writes across both phases; unchanged controls
are checked throughout. SQL is never retried. Preserve both journals, cumulative
metering and unknown-cost reserves. The full receipt includes both phases' reads,
writes and requests and binds the operator envelope hash.

Submit only the sanitized integrity envelope using the existing `pr.yml` manual
dispatch's `operator_proof_json` input at the exact PR source branch. The upload
job has no cloud credential or environment, and accepts only owner actor ID
40179660 on attempt 1. No OAuth credential is sent to GitHub. The protected stage
checks the server-authored dispatch actor/source/attempt, immutable artifact
digest, nonce, expiry and integrity receipt before its complete read verification. It
retains a separate full receipt at the flat downstream artifact path, together
with the nested operator evidence and failure-cost journal. Partial proofs,
ambiguous results, altered sources and multiple submissions fail closed.

Each protected release job consumes its own same-run envelope and checks its
hash, full receipt and current controls before the custom-domain cutover.
The focused hosted checks use the operation's live/control reservation after
cutover. A verification-only recovery in the same protected job retains the
first attempt's reservation and rechecks the proof journal, source, assignments,
write custody and headroom. Account analytics lack an ingestion watermark, so
the observed write counts corroborate the owner's continuous custody declaration.
For a later authorized operation with uncertain custody, verify the candidate
again. [Hosted checks and recovery](ci-reliability/SIMPLER-DEPLOYMENT-PLAN.md#corpus-owner-steps)

Live GitHub authorization observations use only allowlisted metadata GET routes.
For HTTP 502/503/504, retry that GET once after 250 ms; each CLI call has a
15-second timeout. Require the recovered fresh response to pass every existing
run/job/source/label/main check and recheck challenge expiry after observation.
Persistent outages, other HTTP errors, malformed metadata, timeout ambiguity or
revoked/changed authorization stop the proof. This does not retry SQL, owner
dispatches, diagnostic writes, deployments or any other mutation. A stopped
proof retains its measured/unknown costs in the same ledger and needs enough
remaining authorized reads and diagnostics before any new complete proof.

The owner-approved preview authorization `pr170-preview-checkout-review-20261030-01` reserves
3,510,997 reads, hard cap 3,800,000 across retries, and four total diagnostics and
at most four writes. Admission also requires unsampled account usage plus the
whole proof and 200,000 uncertainty reads to fit the existing 4,000,000 operating
ceiling; account writes plus four must fit 80,000. Start only when the entire
90-minute window fits the UTC quota day. Other preview data writes are reserved
for that window; application reads may continue. This is an owner reservation,
not a provider-enforced lease.

The owner approved an additive continuation after **October 31 00:05 UTC**:
the same preview authorization/ledger has a **4,583,687 cumulative read cap and
eight total diagnostic commands/at most eight writes**. Its existing measured
1,072,690 reads and four commands/writes remain spent. This leaves exactly the
3,510,997 full reservation and four new diagnostics/writes for one fresh proof;
the prior failed attempt and native evidence must remain in the ledger.
The producer and both receipt consumers reject counters below those known
spent totals; a missing/recreated zero ledger cannot activate this extension.
These expanded cumulative bounds apply only to preview challenges created at
or after that approved time. Each proof still has the original 3.8M hard cap,
exactly four diagnostics/at most four writes and the complete source-bound
verification. Production retains its original cumulative 3.8M/four allowance.
The continuation renews the prospective ≤90-minute preview data-write
reservation. Normal 200K uncertainty and the 4M operating ceiling apply after
the reset; no October 30 margin waiver carries into October 31.

For **October 30, 2026 UTC preview only**, the owner explicitly waived the
200,000-read analytics uncertainty margin to complete this security release.
Admission requires usage + the full 3,510,997 reservation ≤4,000,000. The source
derives this exception from the actual preview role and UTC day; production
and every other day retain the 200,000-read margin. The protected admission
journal records the waived margin and date, and the operator's four-command
phase applies the same policy. Periodic unsampled usage, local/in-flight cost
accounting, unknown-cost reserves, the 4M operating ceiling, 3.8M cumulative
proof cap, four-command/write limit, single-UTC-day window and all complete
verification/source/approval checks remain. The owner accepts the reduced
allowance for analytics ingestion delay; no account, token, binding or billing
change is involved. The earlier quota-refused run issued no SQL and remains
recorded at zero cost in the same persistent ledger; this source correction
does not reset the allowance.

For **October 29, 2026 UTC only**, the owner waived the usual production read
buffer for this preview. The existing operator authorization may therefore use
the 5,000,000-read Free allowance, retaining the 200,000-read analytics margin
and reserving 500,000 reads for the unchanged fixed live audits. Full-proof
admission requires usage + 3,510,997 + 200,000 + 500,000 ≤ 5,000,000; periodic
checks preserve that live-audit reserve. The complete proof's 3.8M cumulative
cap, four-command/write limit and all other checks are unchanged. The exception
is rejected for production and outside that UTC date. Production queries may
exhaust the shared allowance before the 00:00 UTC reset, a risk accepted by the
owner. That historical follow-up has ended.
The operator OAuth analytics endpoint returned a provider rate-budget error even
with the documented account-based header. That header did not resolve admission
and is not retained. Routing quota/read verification through the existing protected
read token avoids granting additional access or transferring that token locally.
An integrity-only receipt cannot pass the deployment receipt consumer.

Production uses the same full receipt consumer behind its existing separate
environment and release gates. A preview receipt cannot authorize production.
Production needs its own source-matched fresh proof, budget, timing and rollback
approval. No merge or production dispatch is authorized in this preview task.
SEC-06 remains open and paused; corpus activation and broader process work wait.

The PR #170 source-admission gate additionally requires the unprivileged shared production-validation rehearsal. Historical PR #167 preview budgets/receipts remain frozen and cannot authorize this changed source/tree. No PR #170 proof or production continuation is approved by publishing this correction.
