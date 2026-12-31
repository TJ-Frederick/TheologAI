# Worker operations

<!-- theologai-release-authority v1 role=operations-runbook current=docs/CURRENT-RELEASE.md -->

See the [current release snapshot](CURRENT-RELEASE.md) for live assignments and the [deployment procedure](DEPLOYMENT.md) for updates and rollback. [Earlier operations history](https://github.com/TJ-Frederick/TheologAI/blob/445b06f350ae683c3befc924eb3ac278e1342814/docs/worker-operations.md)

## Released security posture

SEC-01–05 are resolved in production through PR #170 / [run 41256928054](https://github.com/TJ-Frederick/TheologAI/actions/runs/41256928054). Input/diagnostic bounds, patched Node/dependencies, stable-IP limits and separated build/deployment trust are released. [Findings and residual risks](SECURITY-REVIEW-2026-10-22.md) are the security status register; [completed evidence](security/SEC01-05-PRODUCTION-COMPLETE-2026-11-01.md) records verification. SEC-06 remains **open and paused**: existing account/permissions/bindings and normal preview → test → production gates stay in place. No new credential check, permission change, account migration or unconditional preview block is approved.

## Anonymous MCP request limit

The public Worker remains anonymous. It uses Cloudflare's Rate Limiting binding
as an abuse-control boundary, not as authentication or exact usage accounting.

- Limit: 120 accepted MCP requests per 60 seconds.
- Key: SHA-256 of a versioned combination of `CF-Connecting-IP` and
  `User-Agent`.
- Scope: per fingerprint, per Cloudflare location. Cloudflare's counters are
  permissive and eventually consistent, so brief bursts can exceed the nominal
  limit.
- Exemptions: rejected origins, unknown paths, unsupported methods, and CORS
  preflight requests do not consume tokens.
- Rejection: HTTP 429 with `Retry-After: 60`, `Cache-Control: no-store`, and the
  same exact-origin CORS policy as successful requests.

Production and preview deliberately use different namespace IDs in
`wrangler.toml`. Reusing a namespace ID would make equal keys share counters
across Workers in the same Cloudflare account.

### Failure policy and telemetry

Rate-limit binding errors **fail open**. This keeps the anonymous, read-only
research service available during a binding outage. Every such failure emits a
structured `theologai.worker.rate_limit.failure` error event with
`policy: "fail_open"`. Rejections emit
`theologai.worker.rate_limit.rejected` warning events.

Neither event contains the raw IP address, raw user-agent, nor hashed
fingerprint. General request telemetry likewise records only whether an IP and
user-agent were present. Operators can correlate incidents with Cloudflare's
ray ID and location metadata without persisting the client identity used by the
limiter.

Cloudflare currently does not expose Rate Limiting binding metrics in its
dashboard. Monitor the structured 429 events through Workers Logs and Traces.
Workers Logs sampling means every event is emitted by the application but not
necessarily persisted by Cloudflare.

### Parked public-edge traffic investigation

A sustained anonymous client from AWS infrastructure in Frankfurt has generated
heavy production invocation volume. The current Worker-side limiter cannot
prevent those requests from counting as Worker invocations. The custom domain
and ordinary-request production legacy-host redirect are already deployed.
`workers_dev` remains enabled and the one exact abusive-poller tuple remains a
temporary mitigation. Disabling `workers_dev`, changing or removing that tuple
rule, or adding a narrowly scoped WAF control while preserving public MCP
access each remain separately owner-gated. No Cloudflare Access, hostname, WAF,
or limiter change is currently approved.

## Donation verification preview smoke test

Preview verification should use a read-only, already-mined public transaction
selected at test time. Do not send funds from a test wallet and do not commit a
transaction hash as a golden fixture.

1. Select a finalized transaction visible in the relevant chain explorer that
   already transfers a supported asset to the configured donation recipient.
2. Cross-check the hash, successful receipt, positive transfer value, exact
   token contract (or native asset), and recipient against the chain RPC before
   calling the preview tool. A second explorer or RPC view is useful when the
   transaction is used as release evidence.
3. Call `verify_donation` on the preview endpoint with that hash and expect
   `verified`, then record the returned chain and explorer link. For a negative
   smoke check, use a separately selected public transaction and assert the
   expected non-verifying status; never infer a fixture's status from its hash
   alone.

The hash may be supplied as an operator-only environment value or manual test
input after the preflight above, but it must not be embedded in source or
tests. This keeps the check deterministic at execution time without making an
unverified historical transaction part of the release contract.

## Donation RPC defaults and failure semantics

The zero-configuration defaults are public, unauthenticated endpoints:
Ethereum uses LlamaRPC, Base uses Base's documented standard mainnet endpoint,
and Radius uses its documented mainnet endpoint. They are suitable for light
preview smoke checks, not an availability commitment. Public endpoints can be
rate-limited or unavailable, so operators can provide chain-specific RPC URL
secrets when a higher operational budget is approved; no paid provider or
secret is required by the code.

The verifier treats an explicit transaction/receipt-not-found JSON-RPC error as
the same evidence as a JSON-RPC `result: null`, while timeouts, HTTP failures,
rate limits, malformed responses, and other RPC errors remain `unavailable`.
An arbitrary syntactically valid fake Ethereum transaction hash is therefore
only an error-taxonomy exercise, not a deterministic health probe. An
Ethereum `unavailable` result during such a check is a non-blocking
provider-availability observation, not evidence of absence or verification.
Release smoke tests must use an operator-selected, already-mined public
transaction checked at execution time, never a committed golden hash or a
newly sent transaction. Keep `unavailable` fail-closed and distinct from
`absent`.
Verification results include per-chain states so a healthy chain's evidence is
not hidden when another provider is down.

Production request-lifecycle logs are disabled. Preview keeps them enabled for
diagnostics. Rate-limit failures/rejections and sanitized unexpected runtime
errors remain structured security events independent of that lifecycle switch.
