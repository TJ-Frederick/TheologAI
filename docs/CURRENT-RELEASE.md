# Current release snapshot

<!-- theologai-release-authority v1 role=current-snapshot current=self -->

This dated, sanitized record is the repository's sole present-tense release
identity authority. Staging and production serve the same verified historical
research database. The previous production Worker and database are retained for rollback.

## Latest verified production release — December 8, 2026 (Eastern)

Production accepted the historical research release at 9:27 p.m. Eastern.
The release adds canonical Westminster and Trent references, the Formula of
Concord, Luther’s *Bondage of the Will*, and disclosed vocabulary expansion
when a literal search has no hits. [PR #238](https://github.com/TJ-Frederick/TheologAI/pull/238)

| Environment | Deployment | Worker version | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `3bc38028-2fcf-40fb-a4e4-0102be40cf8f` | `70a1f83a-96d2-4d63-8943-12b83033f8c0` | `theologai-preview-20261204-historical-228-a` / `8201e0c8-c192-4300-8451-bf6caf0f4824` |
| Preview — control at production verification | `05077614-110b-40c5-ba71-71846a078238` | `c518ee26-47f8-4c30-84b6-cdc5ecf528d1` | `theologai-preview-20261204-historical-228-a` / `8201e0c8-c192-4300-8451-bf6caf0f4824` |

Preview matched the December 4 proof against all 41 current source table
digests. Three hosted queries verified the schema catalog, migration ledger,
and corpus markers for 346 metered row reads and zero writes. The owner confirmed
custody. Unsampled D1 analytics reported the four original index diagnostics
and zero subsequent writes. Preview passed 12 hosted checks per MCP protocol version
on the first pass. [Preview run 48207607696](https://github.com/TJ-Frederick/TheologAI/actions/runs/48207607696)

Production promoted the accepted tree `68f4d0bfd9eb6a0414fd5160e622a6630a9d4e18`
as merge `d209dbf5dbc395e54bf08e55ad1f749f1a6c093b` under a separate
grant and environment approval. Production proof reuse issued zero SQL queries.
All 24 hosted checks passed on the first pass. Final routing confirmed both
assignments. The production acceptance receipt SHA-256 is
`c8c4be229b91d02aa41c7bf6f7c9480f8720690339e010f8034e25ec0743247d`.
[Production run 48211393085](https://github.com/TJ-Frederick/TheologAI/actions/runs/48211393085)

Rollback requires a separate owner decision. The matched predecessor is
deployment `82e66187-5fa4-4aa7-b80f-878814426b20`, Worker
`6079270a-99aa-4c47-98d7-623ddaeeb260`, and D1
`theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f`.

## Historical research preview — December 4, 2026 (Eastern)

| Environment | Deployment | Worker version | D1 |
| --- | --- | --- | --- |
| Preview | `98b4641e-7904-4aaf-b2b9-0ba0b670dc9c` | `2f791e95-ecb1-499a-a1d0-c51092a8dc18` (#183) | `theologai-preview-20261204-historical-228-a` / `8201e0c8-c192-4300-8451-bf6caf0f4824` |
| Production control | `82e66187-5fa4-4aa7-b80f-878814426b20` | `6079270a-99aa-4c47-98d7-623ddaeeb260` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |

The hosted D1 passed all 192 readiness checks and the historical source
audits, including 6,378 Aquinas rows across 455 pages. After the quota
reset, the remaining 468 queries read 44,987 rows and wrote zero.

The protected run verified 1,679,976 rows across 41 tables and all four
search indexes. It accounted for 3,426,984 proof reads and four diagnostic
writes. After D1 rate-limited one schema read (7429), the verifier retained
the completed checks, reserved 4,096 reads for the unknown cost and repeated
that read after its cooldown. All 24 live checks passed on their first pass
across the two MCP protocol versions. [Protected preview run](https://github.com/TJ-Frederick/TheologAI/actions/runs/47453232940)

The accepted source is `0f7262dacc9d5ea1a464402fb51948889a5dc524`, tree
`f37283ff5d44560659baf4fb9b7a02fe3fe73338`. The acceptance receipt SHA-256 is
`d9e58650be5e48292b813a7d57c20575a8a3e40c227bc78020185d37362f0ab1`.
[Preview PR #230](https://github.com/TJ-Frederick/TheologAI/pull/230)

## Historical production release — November 26, 2026

[PR #223](https://github.com/TJ-Frederick/TheologAI/pull/223) reuses validators
for three immutable built-in MCP output schema snapshots. Mutable schema edits
still select validators by schema content. All 370 local Workerd response
hashes matched the prior application release on the same corpus.

Production source `0dfe89f512c2842683f3ac9708b7ea84beb32ce3` matches tree
`d824e9996fc761e0a9e73541a34d54791989d748`, accepted by
[protected preview run 45860370033](https://github.com/TJ-Frederick/TheologAI/actions/runs/45860370033).
[Protected production run 45862838532](https://github.com/TJ-Frederick/TheologAI/actions/runs/45862838532),
attempt 1, promoted that bundle on the existing schema-0010 production D1.
Preview and production each passed **8/8** checks across both MCP protocol
versions. Final routing matched the accepted Worker and D1, and the preview
control stayed stable throughout production promotion.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `82e66187-5fa4-4aa7-b80f-878814426b20` | `6079270a-99aa-4c47-98d7-623ddaeeb260` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `9b67c85b-81bf-45c8-b6b3-b1fcd74a47f9` | `d3f1b4e5-0721-4b3f-92a9-a5c96258a547` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`e2643a1f5248290aa4a17554d49dd01c1f738d26f996e236ff41c7c37801f2a3`.

## Historical application release — November 26, 2026

[PR #221](https://github.com/TJ-Frederick/TheologAI/pull/221) gives the internal
original-language study result separate types for selected tokens and
disambiguation candidates. All 370 local Workerd response hashes matched the
prior application release on the same corpus.

Production source `51845bc6cca2b3fb14607f0feca37eed7ce97783` matches tree
`572811fc4ad299e4385622d33bb114ad04a5395a`, accepted by
[protected preview run 45848741953](https://github.com/TJ-Frederick/TheologAI/actions/runs/45848741953).
[Protected production run 45853620634](https://github.com/TJ-Frederick/TheologAI/actions/runs/45853620634),
attempt 1, promoted that bundle on the existing schema-0010 production D1.
Preview and production each passed **8/8** checks across both MCP protocol
versions. Final routing matched the accepted Worker and D1, and the preview
control stayed stable throughout production promotion.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `e80046dd-fa37-4d6d-9298-e659b655e77f` | `d0be9ff2-eed5-4605-8ab9-83e7186da402` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `a80e926b-fdd2-46be-bc02-05148e98ea26` | `342a6677-fe4a-4d8c-b82c-b625ab43daa1` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`ffd40a42d8725405956b76c15fd4aca41a55fff03af217e41e89967abba373ed`.

## Historical application release — November 26, 2026

[PR #218](https://github.com/TJ-Frederick/TheologAI/pull/218) starts
single-segment UBS parallel lookahead from the matching segments. Multi-segment
lookup retains planner-selected join order. Group ordering, continuation, and
the public tool contract stay the same.

Production source `f921238dca06f058b8dd86a9b7f2aa4272b37cbf` matches tree
`e873774379c333d4f5a5beeedb57b308dfee692a`, accepted by
[protected preview run 45844257978](https://github.com/TJ-Frederick/TheologAI/actions/runs/45844257978).
[Protected production run 45846352500](https://github.com/TJ-Frederick/TheologAI/actions/runs/45846352500),
attempt 1, promoted that bundle on the existing schema-0010 production D1.
Preview and production each passed **8/8** checks across both MCP protocol
versions. Final routing matched the accepted Worker and D1, and the preview
control stayed stable throughout production promotion.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `c76b0490-76b9-42f5-b285-e6b8bbbe17af` | `645191de-b4e8-4c12-ac4d-f57a01d824f3` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `723c7c21-dbb8-4686-969a-dffc6f6cc449` | `093b2c1c-109c-4539-b6bc-b24ecede576d` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`de63a8786847ff7db4420264506ffaa19f82d7d0880f4df5b0fdc8ec32b40ba8`.

## Historical application release — November 26, 2026

[PR #217](https://github.com/TJ-Frederick/TheologAI/pull/217) shares UTF-8
base64url encoding across hierarchy, Strong’s occurrence, and UBS parallel
group cursors. Each retains its existing token format and validation rules.

Production source `7ad05214ac9d384b127220d947e89a862361acc0` matches tree
`f0237be51eac892530ea5fa82d8797029179c8f3`, accepted by
[protected preview run 45837487221](https://github.com/TJ-Frederick/TheologAI/actions/runs/45837487221).
[Protected production run 45841904181](https://github.com/TJ-Frederick/TheologAI/actions/runs/45841904181),
attempt 1, promoted that bundle on the existing schema-0010 production D1.
Preview and production each passed **8/8** checks across both MCP protocol
versions. Final routing matched the accepted Worker and D1, and the preview
control stayed stable throughout production promotion.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `cc7d0dbe-7469-42c9-af89-1d6e3e3795ec` | `0771e5b4-be08-434f-99d8-4c520f26055d` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `cdf14c81-d0f2-4684-829d-01b27b162833` | `872feda9-c01f-4493-8ee9-6d13c34a0eb1` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`4524ba0d845bb6fd7dd92e6c34b1294ea29d6087b95b6d8e55e96d5772d904dd`.

## Historical application release — November 26, 2026

[PR #214](https://github.com/TJ-Frederick/TheologAI/pull/214) made schema v3
the public `original_language_study` contract. Omitted `depth` selects
`intermediate`, `technical` adds bounded indexed occurrence pages, and clients
with a v2 cursor restart the study with the current schema.

Production source `c794aacea7a553645f6ecde64fd570d4d06784aa` matches tree
`7b46107a5a7f974dd45f057e5c8785960bd26360`, accepted by
[protected preview run 45765090892](https://github.com/TJ-Frederick/TheologAI/actions/runs/45765090892).
[Protected production run 45821581700](https://github.com/TJ-Frederick/TheologAI/actions/runs/45821581700),
attempt 1, promoted that bundle on the existing schema-0010 production D1.
Preview and production each passed **8/8** application checks, including the
advertised v3 tool schema in both MCP protocol versions. Final routing matched
the accepted Worker and D1, and the preview control stayed stable throughout
production promotion.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `2af3f9eb-f2fd-48c5-9108-9287becd4e84` | `3935b66e-8a5a-4932-9f3c-63eb59150bd6` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `30f78b5e-8717-4baa-9851-ab0f5dfcfa15` | `5a029d6b-9216-4ffb-a0df-3e2ca8c3023a` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`efdccbaca047c0901332bfba8a45ff1cb869727dd06f9bd476856fe10da29355`.

## Historical application release — November 25, 2026

[PR #209](https://github.com/TJ-Frederick/TheologAI/pull/209) reuses the bundled
legacy parallel-passage index within each Worker isolate. Repositories and
request bindings remain scoped to each request.

Production source `91eed01dbc71b620fae6906190ac1a65087a1c94` matches tree
`72c1a71ff62d1858c3d572a335a1e8e0b988716f`, accepted by
[protected preview run 45738915030](https://github.com/TJ-Frederick/TheologAI/actions/runs/45738915030).
[Protected production run 45753029561](https://github.com/TJ-Frederick/TheologAI/actions/runs/45753029561),
attempt 1, promoted that bundle on the existing schema-0010 production D1.
Preview and production each passed **8/8** checks across both MCP protocol
versions. Final routing matched the accepted Worker and D1, and the preview
control stayed stable throughout production promotion.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `40226983-9fa3-4806-a102-41388dd8e9c5` | `e8f0152b-9672-4ece-9206-57d7c9ce8d9f` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `d55562e1-9c93-4968-8667-15c5bc032a92` | `aa06ae69-7410-4924-bd8d-3f3022178b36` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`fe213686ea89d4d2cc488d0d0c3e05ef912e3f100944c1f8ad81eeb0808785e1`.

## Historical application release — November 25, 2026

[PR #208](https://github.com/TJ-Frederick/TheologAI/pull/208) shares one
successful historical catalog read across each primary-source search plan while
preserving per-query failure handling. It includes the provider coverage
projection from [#207](https://github.com/TJ-Frederick/TheologAI/pull/207) and
the release-guidance update from [#206](https://github.com/TJ-Frederick/TheologAI/pull/206).

Production source `e4d7dc9bca51074023c1c8046ea1b861dc835dd6` matches tree
`906181bdd9e75d7fcf914ca6d2e18d746002ef4f`, accepted by
[protected preview run 45731501588](https://github.com/TJ-Frederick/TheologAI/actions/runs/45731501588).
[Protected production run 45736021208](https://github.com/TJ-Frederick/TheologAI/actions/runs/45736021208),
attempt 1, promoted that bundle on the existing schema-0010 production D1.
Preview and production each passed **8/8** checks across both MCP protocol
versions. Final routing matched the accepted Worker and D1, and the preview
control stayed stable throughout production promotion.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `1ff1e2ae-bbcf-4a2b-b136-2d3f5e13250a` | `dcf07c1f-ea1f-4156-9d51-c850cf77b9d7` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `8731f91a-957e-419c-8c35-797594ecbf45` | `61fa95c2-8c29-4bc6-93dd-4c6498eebae1` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`aa3b6bb3833dc4b755765978c9feb1c728c6965bc025cdd8641bac3e3a1b3a84`.

## Historical application release — November 25, 2026

[PR #199](https://github.com/TJ-Frederick/TheologAI/pull/199) combined the
provider response-cache validation fix, the indexed expanded-morphology query
from [#192](https://github.com/TJ-Frederick/TheologAI/pull/192), and the narrow
release classifier update from [#204](https://github.com/TJ-Frederick/TheologAI/pull/204).

Production source `677a04432f3377f2e5da03c5a51dde0663123277` matches the
tree `ae0bbfcbe91a83ca82ab0529afb539dfc2926a2e` accepted by
[protected preview run 45706369705](https://github.com/TJ-Frederick/TheologAI/actions/runs/45706369705).
[Protected production run 45717106994](https://github.com/TJ-Frederick/TheologAI/actions/runs/45717106994),
attempt 1, promoted that application bundle on the existing schema-0010
production D1. Preview and production each passed **8/8** checks across both
MCP protocol versions. The production workflow confirmed final routing and
preview isolation before recording acceptance.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `552a8ab9-c6c7-4a00-acbc-0f0d3bc880a4` | `86541c84-23a3-4ef2-86dd-d63667b29ea5` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `3e701289-43e8-4291-9bf7-4dd50fe0a4ad` | `3a64ff6f-e2dd-4376-8a08-0f113a92e400` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`b8dd88b01283bfe4237977d0440a2814ec03cfed2a6d9488f1f656de03a7c7ee`.

## Historical application release — November 24, 2026

[PR #190](https://github.com/TJ-Frederick/TheologAI/pull/190) restored
footnotes in Bible translation comparisons, and
[PR #191](https://github.com/TJ-Frederick/TheologAI/pull/191) batched
historical catalog reads. The combined
[PR #195](https://github.com/TJ-Frederick/TheologAI/pull/195) also added
compact ranking for work-diverse search and tightened release baseline and
preview eligibility checks.

Production source `f79e1978872aac0bf163409846be13d33973cbd9` has the exact
tree `c8ed236e0c6b88c1ed5d5f159e1c77732549126f` accepted by
[protected preview run 45505223910](https://github.com/TJ-Frederick/TheologAI/actions/runs/45505223910).
[Protected production run 45510247088](https://github.com/TJ-Frederick/TheologAI/actions/runs/45510247088),
attempt 1, deployed that application bundle on the existing schema-0010
production D1. Preview and production each passed **8/8** checks across
both MCP protocol versions. The final routing check confirmed the production
D1 binding and preview isolation before the workflow recorded acceptance.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `485d1cc7-9244-4038-8887-ecca6387b073` | `e41a0440-8708-4aa3-a274-1fb39ec51c64` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `84fbbf0b-760a-4fde-9033-758124fb3716` | `337319a3-9ca0-41e1-8dea-f6579e981beb` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The protected run retained its matched predecessor and acceptance receipt.
The receipt SHA-256 is
`4f8f41397bb19cfa5ac9156052f5abf6e34dfcac7f379e1b1f08ac385c71dac8`.

## Historical application release — November 24, 2026

[PR #187](https://github.com/TJ-Frederick/TheologAI/pull/187) bound
donation verification to the requested transaction evidence.
[PR #188](https://github.com/TJ-Frederick/TheologAI/pull/188) removed the
unnecessary transliteration query for full Strong's search pages. Production
source `94352f2a2c65b11c5756a69a3f7b0318ef8c8230` has the exact tree
`e1315f775601b9404e95a2ced6de89ed5f034fc5` accepted by
[protected preview run 45481065009](https://github.com/TJ-Frederick/TheologAI/actions/runs/45481065009).

[Protected production run 45488723004](https://github.com/TJ-Frederick/TheologAI/actions/runs/45488723004),
attempt 1, deployed the preview-tested application bundle on the existing
schema-0010 production D1. Preview and production each passed **8/8** checks,
four per MCP protocol version. The production workflow confirmed final routing,
preview isolation, and the exact source tag before recording acceptance.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — verified serving assignment | `bbc8d4b1-a8bc-4af9-8adf-cf4e07669afb` | `3a74b8d2-03aa-4667-bffa-f18be5c850af` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control at production verification | `c8936eb6-cf5e-4e7f-8e3b-5041be5fb492` | `df51d773-8960-4c0b-8148-7064c6738a7d` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The run retained the accepted production receipt
(SHA-256 `5d49b7f11c5afccd9c8753095cbf1a5974e4569fcfe7e24c9c321f931afe20b1`)
and the matched predecessor. The [reviewed serving record](../release/serving.json)
remains the starting baseline. The later successful protected deployment takes
precedence for subsequent release classification.

## Historical corpus release — November 24, 2026

PR #184 merged as `9e479e723d96a12c61063e28781f084f0b574fb6` with tree
`75ebacf612cdc743c202ddaff7376d56794c32b3`. Protected production run
[45324148171](https://github.com/TJ-Frederick/TheologAI/actions/runs/45324148171)
switched traffic to the Worker below, then stopped on an HTTP 503 during the
Richard Hooker search. GitHub retains the original failure conclusion.

At 11:10 a.m. Eastern, the verification-only pass completed **370/370**
production checks, 185 in each MCP protocol version. It passed the Hooker
search, Norton lookup and Aquinas search. Routing observations before and
after the pass matched both assignments below and confirmed 100% production
traffic on the same Worker. The pass stayed within the approved cumulative
29,570,000-read cap. The sanitized per-check report has SHA-256
`85691ed16189b5ff343996e9bb9cc55567e37a4b089b0f613ace63e30aba0679`.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — sole 100% assignment | `41d8904d-5b4a-473e-a1e1-31a493bf0d33` | `e1942c16-9938-433e-8a17-f51fca541043` | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |
| Preview — control observed before and after verification | `2b6c65ba-15c8-471b-8b79-9205398fef07` | `10ef3591-bf3f-430e-9b0c-bb3b59a3bf53` | `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48` |

The production D1 retains its historical name and serves the schema-0010 corpus.
[The reviewed serving record](../release/serving.json) pins the November 24
assignment at Deploy Production run number 150. A later successful protected
deployment with a completed acceptance record takes precedence.

## Historical completed production release — November 3, 2026 UTC

PR #172 merged as `701ab6295f033105ec306f7878a85e294cba0f6d`, preserving preview-tested tree `6251804e5463ef279a29e9134971bac5166de57a` and exact parents `8a0ad10c53d81b1e575dfd6b4b3df876d77ed5dc` / `e705f8d9d123fa6503745abd9ad7fb5cb4c108ca`. [Protected production run 41645812927](https://github.com/TJ-Frederick/TheologAI/actions/runs/41645812927), attempt 1, passed the canonical plan, source-bound preview prerequisite, all five validation suites, separate owner-authenticated production admission, complete fresh proof, deployment, live audits and final routing/isolation checks. Independent final review accepted all 56 retained evidence hashes and reconciled both phase costs.

### November 3 production assignment

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — sole 100% assignment | `f6c9a995-0940-4758-a9a9-14f1389a9ab3` | `d2e2bd87-1213-4ba5-891d-e0f9b3293cb9` (#142) | `theologai-production-20260811-schema0009-a` / `9bc79346-338b-439e-a2a5-424f4418eb21` |

### November 20 preview control

On November 20 the protected preview verification observed deployment `62da1803-b313-4dc7-94bf-80d3394957b1`, Worker `8fb1be2c-72f7-4a4e-bbd6-117adfc30410` (#169), and D1 `theologai-preview-20260728-transform11-a` / `62b871a6-5b4d-4d9b-8f52-301f6c878f48`. The hosted check stopped at 222/370 with HTTP 503. The November 3 production assignment continued serving at that time. The separately prepared production candidate was D1 `74f456e2-6951-4003-bb6f-91951342bf8f`. [Protected preview run](https://github.com/TJ-Frederick/TheologAI/actions/runs/44791989825) · [Candidate and deployment procedure](NORTON-AQUINAS-RELEASE-CANDIDATE.md)

### Preview control during the November 3 production release

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Preview — unchanged across production deployment/audits | `52a5387c-9367-457a-8a85-14b23d5dd629` | `3312716e-d347-4f47-8753-787e4aa1808f` (#165) | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |

### November 3 deployment gate and release evidence

The final workflow observations are point-in-time evidence, not a later live inventory. Both existing D1 assignments, account, permissions and custom domains were preserved. Full proof matched 39 tables / 1,625,092 canonical rows: **3,299,468 reads / four diagnostic writes / 3,293 requests**, zero SQL retries or unknown attempts. The protected reader wrote zero rows. Original-language 11/11, historical core 8/8, historical spine 10/10 and two consecutive edge probes passed; preview controls before/after/post-audit were identical. Live-audit D1 reads are outside the proof meter.

Native audit artifact `13236913963` ZIP digest `sha256:a10b9e6c4bf4864387ccd5c6f913a45ed944a3694c51092b677076e3c0e02491`, expiry `2026-12-03T14:14:06Z`; complete-proof artifact `13238310194` ZIP digest `sha256:a030b2fe2baa6cb3cb4e0b38fb546755e73e6f671faf562b937839f6e26423a5`, expiry `2026-12-03T14:11:29Z`. Final identity SHA-256 `ad49840598849b69b8b706ee68ae7f00f1a41aed133fa0b00d2caa84a925e550`; isolation SHA-256 `bd477c954a4799dc94180aefff1226d0cec8169becfd7f33d01deb211db17953`. [Completed reliability release and accounting](ci-reliability/PRODUCTION-COMPLETE-2026-11-03.md).

The fresh matched predecessor is deployment `225b1d85-6a66-44df-b3e9-7581b9f9e4bb`, Worker `862e4a1c-7dd2-4002-9f63-3c6c47551e4c` (#140), on the same production D1. It is evidence only: rollback needs a separate owner decision and fresh matched compatibility/readiness checks. Original consumed ledgers and prior unknown-cost reserves remain unchanged; terminal acceptance does not grant reusable allowance. No retry or rollback occurred. SEC-01–05 remain resolved through PR #170; SEC-06 stays open/paused and corpus activation remains deferred. This documentation reconciliation does not change the deployed source/tree or dispatch production.

## Historical production release — November 1, 2026 UTC

SEC-01–05 are released through PR #170 merge `a1b684bd45cc116d92c1ec7a4d5300c0017d82f2`, tree `5de9bb6facd64a217b44ecd6a08647e7e1e51675`. Protected production run `41256928054`, attempt 1, passed every CI, source-bound preview handoff, complete fresh production verification, custom-domain/ESV deployment, live audit and final reconciliation/isolation check. Independent read-only controls at `2026-11-01T01:03:53.500Z` matched the final assignments below. This supersedes the older observations retained afterward.

## November 1 production assignment (historical)

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — sole 100% assignment | `225b1d85-6a66-44df-b3e9-7581b9f9e4bb` | `862e4a1c-7dd2-4002-9f63-3c6c47551e4c` (#140) | `theologai-production-20260811-schema0009-a` / `9bc79346-338b-439e-a2a5-424f4418eb21` |

## November 1 preview control (historical)

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Preview — observed unchanged | `c81e3a6c-d3c2-426c-9b8b-5925d294c2da` | `95eda346-80fd-42e1-b233-de978107c16b` (#163) | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |

## November 1 deployment gate and release evidence (historical)

Production fresh proof passed all 39 tables / 1,625,092 rows and every required integrity check: 3,299,468 reads / four diagnostic writes, no retries or unknown attempts, read token zero writes. Original-language 11/11, historical core 8/8, historical spine 10/10 and edge stabilization passed. Both phase costs, complete journals, native provenance/digests and matched predecessor evidence were retained. Existing live-audit D1 rows are not separately measured by the proof total.

Native audit artifact `13065050178` ZIP digest `sha256:e6732de29845ee971dc0e80fd1f1b42cd36584b0c1a5df628984c0e4e16bb809`, expiry `2026-12-01T01:03:29Z`; complete-proof artifact `13063489901` ZIP digest `sha256:2dae7467fa1a0d20889fe8502f600194976e98e9499a2cf084141ed81d0cb212`. Final identity SHA-256 `d0e26ab4a71ce30d30966df42066dc913b08de83d811091db7ed795fd984dfe0`; isolation SHA-256 `58d5290f7c9e50021ed7bd0111582e56f47182b17cd55f4164e834830a837bee`. [Completed release and evidence](security/SEC01-05-PRODUCTION-COMPLETE-2026-11-01.md).

The immediate matched predecessor is deployment `244914a5-4c40-4a4e-a71e-c9a1e57038f6`, Worker `8f75b4c3-fb6e-42c2-91a3-df9c1469caed`, with the **same** production D1. It is evidence only; rollback remains separately owner-gated with fresh matched compatibility/readiness checks. Permissions, bindings/account/billing and custom domains remain unchanged. SEC-06 stays open/paused; corpus activation remains deferred. These local release notes do not alter the deployed source tree. [Security findings/status](SECURITY-REVIEW-2026-10-22.md) and [remaining risks](RELEASE-SECURITY-REMEDIATION.md#remaining-risks-and-explicit-limits) record SEC-01–05 closure and the paused SEC-06 boundary.

## Historical stopped attempt — November 1, 2026

PR #170 merged as `a1b684bd45cc116d92c1ec7a4d5300c0017d82f2` with the exact reviewed tree. Production run `41255280880` was cancelled after local private Git object loss blocked exact-merge/operator preparation. No production gate approval, proof SQL/diagnostic write, ESV synchronization, deployment or rollback occurred. The same production ledger is unspent. Read-only controls at `2026-11-01T00:08:06.665Z` confirmed production deployment `244914a5-4c40-4a4e-a71e-c9a1e57038f6`, Worker `8f75b4c3-fb6e-42c2-91a3-df9c1469caed`, D1 `9bc79346-338b-439e-a2a5-424f4418eb21`, and preview deployment `c81e3a6c-d3c2-426c-9b8b-5925d294c2da`, Worker `95eda346-80fd-42e1-b233-de978107c16b`, D1 `74f456e2-6951-4003-bb6f-91951342bf8f`, unchanged. The one-time follow-up was deleted; no retry is scheduled. Stop diagnosis and boundary (retained local record: `security/SEC01-05-PR170-PRODUCTION-STOP-2026-11-01.md`). SEC-06 remains open/paused; corpus work deferred. No new production source-lineage/data-integrity claim follows from this control observation.

## Historical control observation — October 31, 2026

PR #170 protected run `41148281112`, attempt 1, completed the approved security preview for source `d72d2927c97a30fcc50f06be585fa2bf133c6387`, tree `5de9bb6facd64a217b44ecd6a08647e7e1e51675`. All fresh verification, custom-domain deployment, live audits and final source/eligibility checks passed. Receipt created `2026-10-31T00:43:46.359Z`; independent read-only controls/domain observation at `2026-10-31T00:45:00.781Z` matched the following assignments.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — observed unchanged; no PR #170 production deployment | `244914a5-4c40-4a4e-a71e-c9a1e57038f6` | `8f75b4c3-fb6e-42c2-91a3-df9c1469caed` | `theologai-production-20260811-schema0009-a` / `9bc79346-338b-439e-a2a5-424f4418eb21` |
| Preview — new sole 100% assignment | `c81e3a6c-d3c2-426c-9b8b-5925d294c2da` | `95eda346-80fd-42e1-b233-de978107c16b` (#163) | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |

The existing preview custom domain `https://preview-mcp.theologai.xyz/mcp`, account, permissions and bindings are preserved. Fresh proof measured 3,299,468 reads / four diagnostic writes, no retries or unknown attempts; every required check across 39 tables / 1,625,092 rows passed. Cumulative preview spend is 4,372,158 reads / eight diagnostics and writes, retaining prior attempts. All live cases passed: edge stabilization, original-language 11/11, historical core 8/8, historical spine 10/10 and both MCP eras. Live-audit D1 rows are not separately measured by the proof meter.

Native protected audit artifact `13022793506` ZIP SHA-256 `1008ebd2824422567dd3c125bf105677fe1609f7a7a7718949a164d7c2d5c1c1` expires `2026-11-07T00:44:03Z`; v2 receipt SHA-256 `6f75f54d36433989b0b6633a0ce991047ec1bacf2c3acce673c17d7684634ca9`. Native complete proof and owner evidence were independently verified and retained locally. Completion (local-only retained evidence: `../test-output/security-review-2026-10-23/operator-preview-pr170-2026-10-30/preview-completion-summary-d72d292.json`). Final read-only control confirmation (local-only retained evidence: `../test-output/security-review-2026-10-23/operator-preview-pr170-2026-10-30/post-live-control-confirmation-d72d292.json`).

Production source lineage/data integrity was not established by these control observations; its recorded Worker/deployment/D1 tuple is authoritative only for this dated observation. Production requires its own fresh proof and separate approval. Main remains `e45a88c5e063ac6f74b5ef892889318b78f12489`; PR #170 remains unmerged. Tyler subsequently approved its exact production plan for after November 1 00:05 UTC / October 31 8:05 p.m. New York; the one-time production continuation is scheduled, with no merge, production dispatch or mutation yet. The completed preview follow-up was deleted. Production approval plan (retained local record: `security/SEC01-05-PR170-PRODUCTION-PLAN-2026-10-31.md`). SEC-06 remains open/paused; corpus activation remains deferred. This local snapshot update does not alter the preview-verified source tree.

## October 30 production attempt — stopped before deployment

After the authorized reset, PR #167 merged as `e45a88c5e063ac6f74b5ef892889318b78f12489` with the exact reviewed tree. Production workflow `40977856303`, attempt 1, failed required shared Test & Build because a shallow checkout omitted the immutable baseline needed by its handoff regression. The remaining workflow was cancelled; no production environment approval, verification SQL/FTS writes, ESV synchronization, deployment or rollback occurred. Read-only controls at `2026-10-30T00:17:29.314Z` re-proved both assignments below unchanged. The one-time follow-up was deleted. SEC-06 and corpus work stay deferred. Diagnosis and current boundary (retained local record: `security/SEC01-05-PRODUCTION-STOP-2026-10-30.md`).

## Historical control observation — October 29, 2026

**October 30 preview verification observation:** PR #170 source `87dffce` was admitted under the explicit preview-only uncertainty waiver; four FTS diagnostics/writes passed and the full read phase measured 1,072,690 reads before a read-only GitHub live-authorization GET failed with HTTP 502. The full proof did not complete; deployment and live tests were skipped. Native evidence and the same ledger show zero unknown SQL costs. Read-only controls at `2026-10-30T17:25:48.481Z` re-proved both assignment tuples below unchanged. Metadata retry repair is under review, with no additional proof, merge or production dispatch authorized. Current diagnosis and budget boundary (retained local record: `security/SEC01-05-GITHUB-GUARD-STOP-2026-10-30.md`). This is an updated observation, not a new assignment or production source-lineage claim.

Protected PR #167 run `40918123483`, attempt 1, successfully deployed and tested exact preview source `0d754e0dc3d202a6fc31b7ac7757d29968cacc93`, tree `a4137ea6f2d6803964db5448a4f27b8b1ab83b57`, with the final source-bound receipt created `2026-10-29T17:47:44.856Z`.

| Environment | Deployment | Worker | D1 |
| --- | --- | --- | --- |
| Production — observed unchanged, no production release in this task | `244914a5-4c40-4a4e-a71e-c9a1e57038f6` | `8f75b4c3-fb6e-42c2-91a3-df9c1469caed` | `theologai-production-20260811-schema0009-a` / `9bc79346-338b-439e-a2a5-424f4418eb21` |
| Preview — newly deployed sole 100% assignment | `1c5da8ef-992e-4b32-a5e8-6a0c57336797` | `31330d66-e24d-4e8a-b33d-7279171ed280` (#161) | `theologai-preview-20260811-schema0009-a` / `74f456e2-6951-4003-bb6f-91951342bf8f` |

The existing preview custom domain, account, credential permissions and bindings are preserved. Complete verification passed all 39 tables and integrity checks; original-language 11/11, historical core 8/8, historical spine 10/10, both MCP eras, stable routing and pre/post production controls passed. Native audit artifact `12920700077` ZIP SHA-256 is `4dcae64ee3b45fa03084c1e8cbee5430c0481e2ae0b82ae0b8aba8ab371926f8`; final v2 receipt SHA-256 is `ec45851b49f16d4475325d285ceccb2b696ed1336187c40c444521b129c68eb2`. Its November 5 expiry is not new long-term custody authority. Detailed evidence and the production decision are linked from the active task (retained local record: `security/ACTIVE-SECURITY-RELEASE.md`).

Production source lineage was not re-established by these control checks; the observed Worker/deployment/D1 tuple is authoritative for this dated observation. Tyler subsequently approved the exact PR #167 production plan for after 00:05 UTC October 30 under its existing gates and limits; the authorized merge and one production dispatch later occurred, but required CI failed before any Cloudflare production mutation. Work stopped as instructed; rollback remains separately unapproved. SEC-06 and corpus activation remain deferred. This local snapshot update is not a change to the published, preview-verified release tree.

## Historical August 31 production assignment

PR #151 merged as source `50fcc5ea1d460a7869d5c0b5bf29aa26a37cbfc5`
with parents `e7516c9e89f7735adcecac291e81b38ba93720a8` and
`2284a40a4a504f880576477975e5583bd5f63357`, and tree
`e73599eb50cd4a6beb6d756a587118407fc548e2`. Protected run
`33443530427` recorded GitHub deployment `6190302838` and the sole active
Cloudflare production assignment: deployment
`e44c5732-7203-4ac8-87db-f50cbd6761f0`, Worker
`a04644c3-c49b-46e0-a42a-b8489e1f7a99` (version #136), and
`THEOLOGAI_DB` `theologai-production-20260811-schema0009-a`
(`9bc79346-338b-439e-a2a5-424f4418eb21`).

The immediate same-D1 predecessor is PR #145, retained only as predecessor
evidence: deployment `8cefbaf9-1c0f-4565-b1a4-bd4be2ec86a7`, Worker
`387953b4-a0b1-42b3-998c-67afef01e936` (version #134), on that same production
D1. It is not the active assignment.

## Historical August 31 preview control

The preview control observed before deployment, after deployment, and after
the production audits remained PR #151 deployment
`a430e3f5-d634-4c8a-a639-ea04794b7796`, Worker
`38ecbb40-ded3-462e-b264-0a8786c8a4d5` (version #150), and D1
`theologai-preview-20260811-schema0009-a`
(`74f456e2-6951-4003-bb6f-91951342bf8f`). It is a read-only control identity,
not production rollback authority. Protected preview run `33441596793`
recorded GitHub deployment `6190180665` against exact reviewed source
`2284a40a4a504f880576477975e5583bd5f63357` and the same tree
`e73599eb50cd4a6beb6d756a587118407fc548e2` used by the production merge.

## Historical August 31 deployment gate and release evidence

The unprivileged classifier in run `33443530427`, attempt `1`, emitted one
canonical deploy/non-documentation-path plan for base
`e7516c9e89f7735adcecac291e81b38ba93720a8` and exact head
`50fcc5ea1d460a7869d5c0b5bf29aa26a37cbfc5`, covering three records. The plan
recorded `classification_succeeded=true`, `deploy_required=true`,
`decision=deploy`, and `reason=non-documentation-path`. The canonical plan
bytes hash to `bcb18ae5fccebf60244afbbd930bd477eba95033d1cf772360c21ebeac61f7ad`.
The one-day gate artifact was `9777149938`; its ZIP API digest was
`78e66cba5010265aae8d188a481133ac82f9b16b1195cff2ac940895ac4e4f3d`.

The same run uploaded seven distinct post-deployment release-evidence
artifacts. Their GitHub artifact IDs and ZIP SHA-256 values are:

| Evidence | Artifact ID | ZIP SHA-256 |
|---|---:|---|
| D1 readiness | `9777830856` | `748333ef10d10ef775676ee87d6a03c6b02a697a648eed7a8c915dc260910242` |
| release predecessor | `9777833021` | `6c3bbd2aa677b3459ceea9c2ded69440afc90d4a992125ddfd3fdf181f4f8e23` |
| candidate cutover | `9777846323` | `c0ecd643c46213720adfc43cd8534650514b9b2bd4f0425da04329d72bfef5b7` |
| edge stabilization | `9777851001` | `251b5ae91753c09783d472878929c16774297e31506b94291c35a915318f557d` |
| final routing | `9777870204` | `bb264dfbd5028c95f47cc2b40a28b5ce702194879229313bf7940680c7fb1d87` |
| release reconciliation | `9777872282` | `10b727da1af6a041c66c259563bb2b3c1a7582e92902d8f976d0a3bd9ac39ce8` |
| release audit | `9777872720` | `e26b9ae55b9801cb4159a9f8c65874ebbc2c9625ad6c9016cc456ff62d30a9b6` |

All seven ZIP digests matched GitHub's artifact metadata and expire on
`2026-09-30`. Sanitized evidence
proved D1 readiness and authority, exact predecessor/candidate/final routing,
stable edge registration, the original-language 11/11, historical-core 8/8,
historical-spine 10/10 audits, and production/preview environment isolation.
The final routing JSON hashes to
`736025402d589bd9c2fa49d0fb3a5360966caa1626d3278cbebc9d2f26399ced`;
the final isolation receipt hashes to
`8f5f1fab7912a1af540674c42da4f43ad13455deb92f2488ae5e3fa9c66a8d83`.
The original-language, historical-core, and historical-spine audit JSON files
hash respectively to
`2e2e49d7cb12e7effb30a03a90f5702cdd77f20841c8efec186ddda422ea1603`,
`25a1aea31a924ae4dfd4d127cc66ed1a62023bb7b332352163bdc09c46687473`,
and `4b2f68474627b931ecc10063389af438b5edfcfaee18606e3d21f6cee799302e`.
The run made one production Worker deployment and no preview mutation or
D1/schema/data write. The gate artifact is not one of the seven release
artifacts.

## Repository/runtime reconciliation

PR #148 first merged the dual-era implementation as
`c59ecbf278cd8ea473a9f524002ccc7968f51905`. Its merge-triggered run
`33432068547` correctly failed closed before the production environment
because no exact protected-preview receipt existed. PR #149 then opened the
release candidate; its first preview audit exposed stale release-auditor
expectations. PR #150 repaired those auditors. The refreshed PR #149 preview
passed, but its documentation-only merge `e7516c9e89f7735adcecac291e81b38ba93720a8`
correctly classified as no-deploy in run `33441001023`.

The subsequent manual run `33441199613` failed closed before production when
it exposed a preview-versus-production server-version mismatch in the receipt
verifier. PR #151 repaired both verifier sites and added the missing regression
coverage. Its exact head `2284a40a4a504f880576477975e5583bd5f63357`
passed protected preview run `33441596793`; the preview audit and reconciliation
artifact ZIP digests are
`8b626c3509206449edaebca6dc42b1a60a772ffb70bfb470fd07b3973f359fbc`
and `1cdff4e23c58e97a2c7080e0abbb616ea19f7b2dd68dbea108832f6c11ca4bec`.
The source-bound receipt JSON hashes to
`1180fd9b524a6322929a10109aff33ed478c0794fd27eab3569d67eb1e863fc9`.
The merge tree remained identical to the audited preview tree, so production
run `33443530427` retrieved and verified that exact receipt before entering
the protected production environment.

Earlier C2 evidence records that the PR #146 repository state used for the
corrective rehearsal advanced `main` before the C2 reconciliation. It was a
workflow/reconstruction merge, not a documentation-only merge: source
`833c0b1902adb65a91929e1b2acc7ac7c0901a60`, parents
`e5c39c5e113454b264fa1eb1dceab6512899cb2e` and
`fe7ecfb75cc1aa9b032f59159d8b4d559cd970ae`, and tree
`0ba3949ad3acee6100890f07d4f9bcf0cc968f65`. Classifier run `33274343385`
correctly recorded `deploy_required=true`, `decision=deploy`, and
`reason=non-documentation-path` for three records; classifier and verifier
passed. The protected Test, Build & Deploy job was cancelled before any steps.
GitHub deployment `6159929842` moved from waiting to error, with no Cloudflare
deployment, release artifact, or mutation. Its gate plan hash is
`6ed1dc21f7ff94a00b8d73be6cca860abe211e36d166ab4ed8b6a85198611497`, and the
expired gate artifact was `9721037652` with ZIP API digest
`43f8bb323b9408c5ccdef78c979490a57be49c2c11d0ed34f29ea40d4a1025ec`.

The successful protected rehearsal was run `33274529784`, attempt `1`, against
`main` at `833c0b1`; it completed `2026-08-29T21:06:51Z` with Wrangler
`4.114.0`. It was explicitly `deployment:false` with no GitHub deployment.
Receipt artifact `9721279150` (`production-rollback-rehearsal-33274529784-attempt-1`)
has ZIP SHA-256
`d679b73e57c210d92b9033585cf77a13dd433ffd84d12f974665168609d75acc`, receipt
JSON SHA-256 `4c1def9b6e5450212b521c3c5d09512ed1d97aa60cbba51d86bf5205e35cbca6`,
and expires `2026-09-28T21:06:45Z`. All exit statuses were zero;
`trafficMutation=false`, `d1Mutation=false`, and `previewMutation=false`, and
the fixed target was inactive before and after. This proves dry-run
compatibility only, not failover or rollback authority.

The receipt's before/after hashes were unchanged for production deployment
`aff4d2aca359cdf75bdd37c450d3606f3addb70dd0556fb2e070e52f56f04675`, production
version `37b5babca5d505ca3281b29848509e3a4d37dda961ca2dc1344bf8be967f5d1c`,
preview deployment `9f9a9e3c4fa975036653cb3748a738ca949b33d46039507c62be6fbdde24e8f0`,
preview version `1b1b711f8d83e98c191fb84b7a3feda015249b34ac501d1f5022ebfe8f7beac1`,
and D1 inventory `69f0bf4be8f30b4a06759a309a074a04db500a3b72afce170b5deb21170fcbb5`.
Target version proof is `d709dd5189677c399277591f7ebdd2cde0faa32610a739277a763f795786db70`
and target deployment proof is
`d93caa62799e52d77ad0b7be9e1a9b64233f1bf830fababd20aab7149d42418f`.

## Rollback and custody boundary

No historical Worker or D1 is authorized for rollback merely because it is
documented. Never mix a Worker with a D1 from a different captured assignment.
Rollback requires a separate owner decision plus fresh compatibility,
readiness, and complete matched-pair evidence.

Release artifacts are time-limited GitHub evidence. On `2026-08-24`, the owner
selected H1 Option A only for the finite PR #124–#138 cohort and accepted its
natural expiry without a durable archive. That decision does not cover the PR
#145 or PR #151 release artifacts or gates, the PR #146 gate, or the rehearsal
artifact recorded above. This snapshot records their configured expirations
and retained metadata
and digests; it grants no new archive/download, deletion (including
temporary-copy deletion), cleanup, credential, deployment, or rollback
authority. Exact ZIP, content, file-roster, and privacy revalidation may become
unavailable if those artifacts expire, but no broader custody decision is
inferred here.

The fresh rehearsal is satisfied only for the dated run recorded above. The
no-active-binding, reconstruction, compatibility, and exact
owner gates remain in force; no cleanup is authorized. The fixed PR #108
source/tree and Worker/D1 target remain the rehearsal target regardless of the
current PR #151 runtime assignment.
