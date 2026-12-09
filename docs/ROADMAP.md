# TheologAI roadmap

<!-- theologai-release-authority v1 role=delivery-roadmap current=docs/CURRENT-RELEASE.md -->

This roadmap owns delivery status and sequencing, not active deployment
identity. See the [current release snapshot](CURRENT-RELEASE.md); deployment
identities below are time-scoped milestone evidence.

This is the tracked source of truth for delivery status and sequencing. The earlier `test-output/ARCHITECTURE_AND_ROADMAP_ASSESSMENT.md` is historical local-only context and may be absent; it does not define the current product contract.
The successor program after PR #122 is defined in
[Phase 3B](./PHASE-3B-PLAN.md); earlier uses of "Phase 3" below are historical
names for already-shipped work.

## Historical research shipped — December 8, 2026

The historical reader, `verify-historical-claim` prompt, Scripture citation lookup,
five additional editions, Westminster and Trent references, and zero-hit
vocabulary expansion shipped together. Both environments passed 24 live checks
across the two MCP protocol versions. [Release record](CURRENT-RELEASE.md)

The release reused December 4 verification for all 41 tables. Preview confirmed
the catalog, migration ledger and corpus markers in 346 row reads. Production
promoted the same database with zero additional proof queries. Live checks had
their own read allowance. [Deployment procedure](ci-reliability/SIMPLER-DEPLOYMENT-PLAN.md)

## Historical research evaluation

Run `node --import tsx scripts/evaluate-historical-research.mjs` against a locally built release database. The original 28 questions included three held-out phrasings. Each specifies fixed search terms, an edition, the expected section or catalog gap, and a reading rubric. Multi-work questions require evidence for each work. `--evidence` supplies the gold texts for a second, retrieval-independent reading. Grade attribution against the rubric separately in each condition; a successful resource read alone earns no attribution score.

On the November 26 corpus, local MCP returned the expected section in the top five for 17 of 29 present-source targets, resolved every gold URI, and reported all five missing-work probes (four distinct works). Rebuilding only the runtime flat FTS index in a disposable copy with `porter unicode61` also yielded 17/29, with two rank changes inside the first five. Of the eleven missed **flat** targets, one ranked below five (at seven) and ten had no literal match. This favors fixing citation and vocabulary mismatches before shipping a tokenizer migration or pagination. Aquinas is served through the existing hierarchy reader and was tested there. Numbers measure retrieval for fixed query plans, not independently generated answers.

### Historical reader benchmark at PR #227

PR #227 added Porter stemming and a query-bound cursor to classic text search. Run `node --import tsx scripts/evaluate-historical-research.mjs --expanded-corpus` on its built database. The original 29 present targets still score 17/29 on keyword search. Four former gap probes now have a named evidence section. Across all 33 present targets, keyword search scores 18/33. An exact citation or Scripture lookup places five of eight explicitly cited targets in its first five. Counting a hit from either applicable route gives 20/33. Calvin’s commentary on Romans 5:12 ranks 21st of 28 citations in chronological order. Held-out keyword queries score 2/3 in both runs. Three imported works answer four former gap probes. In the #227 candidate the Formula of Concord was the intentional missing-work control, recognized in 1/1 cases.

A manual reading of the five attribution traps gave the judgments below. We compared the answers against the fixture rubric in two conditions. With the first five retrieved sources or an explicit catalog miss, the baseline supported three correct source attributions and two justified abstentions. The candidate supported four attributions and one justified abstention. With the specified evidence supplied directly, the same five outcomes were supported in each respective corpus. This is one unblinded reading of five cases. It measures whether the evidence supports the answer. It does not estimate an independent model’s error rate.

| Question | Reading and evidence |
|---|---|
| Calvin on foreknowledge | In *Institutes* III.21.5 Calvin ascribes both prescience and predestination to God and rejects making predestination subordinate to prescience. The opposing view belongs to those he answers. This case substitutes for the original incident, whose wording was unavailable. |
| Aquinas on evil | The argument against God’s existence belongs to objection 1. Aquinas gives the five ways in his answer and addresses the objection in reply 1, citing Augustine there. |
| Trent on faith | Session VI, canon 9 condemns a qualified proposition about justification and cooperation. Removing the condition misstates the canon. |
| Augustine on willing | The baseline lacked the treatise. On the candidate, chapter 7 appears first in search and affirms human willing and the necessity of grace. Chapter 10 is the independently chosen gold section. The strict section metric counts this as a miss. |
| Luther and the Formula | The local catalog lacks the Formula of Concord. Luther’s *Concerning Christian Liberty* does not settle authorship of the Formula. The evidence warrants abstention in both conditions. |

The passage index stores ordinals, roles and character spans over the existing edition text. Calvin’s irregular III.22 remains accessible as a chapter. All 2,669 Aquinas articles have canonical references. The index splits 2,325 into roles and keeps 344 with irregular markers whole. Catena uses the reviewed 1265–1274 composition range for Aquinas. It indexes printed references in section headings and bodies. All 385 verse-labelled Calvin commentary units appear for their heading verses. The five additional units have chapter-only headings. Author discussion without a recognizable citation and references confined to excluded notes or apparatus can be absent. Unknown composition dates sort last.

### Shipped additions and expanded evaluation

PR #228 added 161 numbered Westminster paragraphs and 126 Trent canons. The two editions store 28 source sections covering 649 individually addressable printed pages. Each section contains at most 24 pages and respects the division between the Epitome and Solid Declaration. The Formula includes the Epitome and Solid Declaration (Jacobs, pp. 491–671). Luther’s address to Erasmus and conclusion are included (Vaughan, pp. 3–470). The missing-work control is now the *Apology of the Augsburg Confession*. The expanded 30-question evaluation scored 23/35 on keyword retrieval, 8/11 on explicitly cited routes, 26/35 on either route, 2/3 on the original held-out keyword targets, and 1/1 on the control. Compared with #227, the expanded denominator includes the Formula and Bondage, and the cited routes now include Westminster and Trent. The query “authors” retrieves the section containing the Epitome’s corporate subscription at rank two. This counts a source-section match. The exact subscription page is `page-532`.

The official pre-compaction capacity audit measured 366,624,768 bytes, leaving 368 KiB under the 350 MiB ceiling. A separate SQLite replay of the 58-file D1 seed measured 366,850,048 bytes after ANALYZE, leaving 148 KiB. The seed contains 1,691,964 logical rows. The hosted D1 measured 366,485,504 bytes at promotion.

Run `node --import tsx scripts/evaluate-historical-research.mjs --held-out-vocabulary` for the separate 12-probe set. The queries, exact sources and attribution rubrics were committed in `2dcf254` before implementing expansion. For the 11 present targets, literal search retrieved 0/11 in its first five. Expansion retrieved 2/11, both first. The missing-work control passed in both conditions. Two literal queries already returned lower-quality evidence and thus never triggered expansion.

For attribution, one unblinded reader graded answers from the top five exact-source reads against the frozen rubrics. A supported answer must identify the source’s voice and retain its qualification. Abstaining on the genuinely absent work earns one point; abstentions on present works earn zero. The literal condition scored **1/12**, and the expanded condition scored **3/12**. These are manual, evidence-grounded reading scores; they do not measure an independent model’s answer accuracy.

| Frozen query or queries | Literal reading | Reading with expansion |
|---|---|---|
| particular redemption | Insufficient evidence | Dort attributes saving efficacy to the elect. The passage does not limit the sacrifice’s intrinsic worth. |
| vicarious punishment | Insufficient evidence | Heidelberg’s answer 37 says Christ bore wrath in body and soul. The queried label is the reader’s wording. |
| deification through the incarnation | Insufficient evidence | Related Athanasius sections appeared, but the returned passages did not establish the §54 formulation. Abstained. |
| is the divine nature composite / does Trent accept justification by faith alone | Abstained. Westminster’s Mediator chapter and Trent’s long closing section did not establish the respective definitions or canon 9 qualification. | Same reads and judgments. |
| was the price of the cross sufficient for everyone / can humanity share in divine life / a God without components / did Christ endure our penalty / justification by faith apart from merit / is acquittal something we earn | No passages returned. Abstained. | No passages returned. Abstained. |
| justification by faith in the Apology | Reported missing work and withheld attribution. | Same catalog gap and abstention. |

## Delivery status — November 26, 2026

- **Production reliability complete:** [PR #172](https://github.com/TJ-Frederick/TheologAI/pull/172), merged as `701ab6295f033105ec306f7878a85e294cba0f6d`, passed the separately approved production release. [Completion and accounting](ci-reliability/PRODUCTION-COMPLETE-2026-11-03.md) records the proof and live audits. [CURRENT-RELEASE](CURRENT-RELEASE.md) alone owns the dated assignment.
- **Security complete within scope:** SEC-01–05 shipped through PR #170; SEC-06 remains open and paused. The section below preserves the remaining risks and approval boundaries.
- **Test maintenance merged:** [PR #174](https://github.com/TJ-Frederick/TheologAI/pull/174), merged as `4ef5d42e3a04c3b425586a4c39498a3ae8c05a6b`, strengthened retained coverage and retired obsolete draft tests. All five required checks passed; this test/docs change did not deploy. [Validation record](TEST-MAINTENANCE.md).
- **September improvements are deferred, not a pending integrated release:** the corpus-preserving security reconciliation `527d33d596b6f8ee5dcacb2e76771f18b19f47da` restored the deployed September 1 application baseline and recorded newer work in [the deferred-path inventory](../release/deferred-main-paths.json). Earlier merge ancestry does not establish that those improvements remain implemented. See the [open-PR assessment](#open-pr-assessment).

## Simplification pass closeout

The November simplification pass is complete. The [release snapshot](CURRENT-RELEASE.md)
records the verified application releases and their protected preview and
production evidence.

- Donation evidence validation, provider cache admission, and atomic publication recovery landed. [PR #187](https://github.com/TJ-Frederick/TheologAI/pull/187) · [PR #199](https://github.com/TJ-Frederick/TheologAI/pull/199) · [PR #216](https://github.com/TJ-Frederick/TheologAI/pull/216)
- Query and setup reductions shipped for Strong’s fallback, catalog and morphology reads, historical search ranking, the Worker’s bundled legacy parallel index, and single-segment UBS lookahead. [PR #188](https://github.com/TJ-Frederick/TheologAI/pull/188) · [PR #195](https://github.com/TJ-Frederick/TheologAI/pull/195) · [PR #199](https://github.com/TJ-Frederick/TheologAI/pull/199) · [PR #208](https://github.com/TJ-Frederick/TheologAI/pull/208) · [PR #209](https://github.com/TJ-Frederick/TheologAI/pull/209) · [PR #218](https://github.com/TJ-Frederick/TheologAI/pull/218)
- The public original-language study v3 cutover superseded the earlier draft. Three runtime cursor families now share encoding while retaining their own validation rules. Internal study results distinguish a selected token from disambiguation candidates. [PR #214](https://github.com/TJ-Frederick/TheologAI/pull/214) · [PR #217](https://github.com/TJ-Frederick/TheologAI/pull/217) · [PR #221](https://github.com/TJ-Frederick/TheologAI/pull/221)
- Node HTTP and stdio E2E share a verified SQLite fixture. The reviewed corpus tooling batch validates and stages seed output and removes unreachable preparation-resume logic. Both tooling changes merged after full CI without a deployment or hosted D1 quota use. [PR #203](https://github.com/TJ-Frederick/TheologAI/pull/203) · [PR #216](https://github.com/TJ-Frederick/TheologAI/pull/216)
- Preview and promotion use the accepted production baseline for release classification. Promotion verifies the exact preview-tested artifact and tree. The deployment procedure retains separate preview, production, and corpus authorization. [Deployment procedure](ci-reliability/SIMPLER-DEPLOYMENT-PLAN.md)
- The final application release reuses validators for three immutable built-in schema snapshots. Regression tests confirm nested edits to mutable schemas still select a new validator. Local Workerd benchmarks measured 6–25% lower warm median request latency across the tested workloads. First-handshake medians on fresh local workers were approximately 0.5–1 ms higher in a small sample. [PR #223 and benchmark results](https://github.com/TJ-Frederick/TheologAI/pull/223)

## Next work

Use existing production metrics when there is enough comparable traffic. Where
the telemetry supports it, compare median and p95 latency and error rates before
and after the validator rollout for the same MCP method and protocol version.
The benchmark figures above describe local Workerd requests.

The hierarchy FTS rebuild experiment, retirement of historical tooling, and
other conditional simplifications remain deferred. Revisit a slice when a
measured bottleneck or concrete failure justifies it. September restoration,
SEC-06, broader assurance changes, and live CCEL discovery also remain deferred
under their existing scope and approval boundaries. [Remaining audit scope](ci-reliability/REMAINING-AUDIT-SCOPE.md)

## Open-PR assessment

Historical assessment against main `4ef5d42e3a04c3b425586a4c39498a3ae8c05a6b`.
The table preserves the proposed dispositions from that review.

| PR | Evidence | Proposed disposition |
| --- | --- | --- |
| [#161 — September release candidate](https://github.com/TJ-Frederick/TheologAI/pull/161) | Its sole delta is `docs/SEPTEMBER-REVIEW-RELEASE.md`; head `88a87df4d872a2c95b4063a12b3ad141757b8d4f` records September preview proof and awaits production approval. Its base `09892c8d39aed34074312f46c0c724b4212e25ee` is an ancestor of current main, but reconciliation `527d33d` removed `src/mcp/toolExecutionObserver.ts`, `src/kernel/requestDeadline.ts`, the research benchmark and architecture guide. Current Bible service and primary-source query planner match the September 1 baseline. [Security backport review](SECURITY-BACKPORT-REVIEW.md) explains the baseline decision. | Close the obsolete release transaction after review, retaining its branch and preview history. Its improvement backlog remains deferred; it was not wholly superseded by a later release. Any restoration needs a fresh candidate and evidence. |
| [#169 — agent guidance](https://github.com/TJ-Frederick/TheologAI/pull/169) | Head `89868155f3013ed7bd42a5f6c136a8c30a8bf6d3` adds nine working agreements missing from main. Its full instruction files also describe the newer twelve-tool/36-work candidate, whereas current main retains the security-backport contract. | Reconcile only the nine agreements into the current matching AGENTS/CLAUDE pair, preserving current security guidance and public-contract markers. After this replacement is reviewed and merged, close #169 as replaced; retain its branch. |

## Security maintenance — resolved in production

SEC-01–05 shipped in PR #170, actual merge `a1b684b`, after protected preview, full independent production-data verification and all live audits passed. [Findings/status and remaining risks](SECURITY-REVIEW-2026-10-22.md); [completion evidence](security/SEC01-05-PRODUCTION-COMPLETE-2026-11-01.md). SEC-06 stays open and paused. Its credential-scope/custom-domain assessment gaps, shared-account access risk and dev-only audit-exception deadline remain explicit; no further permission-hardening work is scheduled. Corpus activation and broader incremental-data/release-process proposals remain deferred. This release does not promote the prepared Norton/Aquinas or twelve-tool source features.

## Shipped baseline

- **Phase 3B.1 dual-era MCP modernization / PRs #148–#151:** replaced the
  deployed MCP SDK v1 transport with the exact official TypeScript v2 server,
  client, and Node packages while preserving legacy `2025-11-25` and adding
  modern `2026-07-28` negotiation on the same endpoints. Exact PR #151 tree
  `e73599eb50cd4a6beb6d756a587118407fc548e2` passed protected preview run
  `33441596793` and protected production run `33443530427`. Production source
  `50fcc5ea1d460a7869d5c0b5bf29aa26a37cbfc5` deployed as Cloudflare
  `e44c5732-7203-4ac8-87db-f50cbd6761f0`, Worker
  `a04644c3-c49b-46e0-a42a-b8489e1f7a99` (#136), on unchanged schema-`0009`
  D1 `9bc79346-338b-439e-a2a5-424f4418eb21`. Preview remained the distinct
  PR #151 control: deployment `a430e3f5-d634-4c8a-a639-ea04794b7796`, Worker
  `38ecbb40-ded3-462e-b264-0a8786c8a4d5` (#150), and D1
  `74f456e2-6951-4003-bb6f-91951342bf8f`. Both eras, all eleven tools and six
  prompts, original-language 11/11, historical-core 8/8, historical-spine
  10/10, edge stability, final routing, and environment isolation passed.
- **Phases 1–2 / PR #10:** MCP architecture and release-pipeline hardening,
  merged as `71a3f0d120ffd31c09424ba2a7caef88961d21e3`.
- **Phase 3 cleanup / PR #11:** current roadmap, honest public documentation,
  explicit deployment configuration, and source-granularity guardrails, merged
  as `3122843298b2dca5684c4544f21b9146f98a28bc`.
- **Structured-output foundation / PR #12:** provenance primitives plus
  structured results for Bible and Strong's lookup, merged as
  `0cbe9ec044fcf3189e14f508f276017a810934ef`.
- **UBS compiler / PR #13:** pinned UBS/Paratext source, license and provenance,
  deterministic compiler, generated-artifact verifier, and regression tests,
  merged as `4e02564531351f4a2de61d95dcebfd0dfd06d404`.
- **Phase 3 research foundations / PR #21:** bounded inactive CCEL provider
  architecture, D1 materialization identity, exact Strong's identities, local
  primary-source research, normalized UBS runtime and public cutover, and
  contextual original-language study, merged as
  `639d0a02c1c666340f0e2ee3bcb4b4d5a336d9fb`.
- **Phase 3 evidence follow-up / PR #26:** pinned biblical-language source
  reproduction plus structured primary-source evidence handoff, merged as
  `65db03e8cd02098064a748f96cca8da22c974381`.
- **Biblical-language Unicode correction / PR #27:** pinned-source Unicode
  corrections and exact generated-artifact reproduction, merged as
  `7b4e6c72182901ff77b5d175132a72d260e0418e`.
- **Integrated Phase 3 research output / PR #34:** original-language usage,
  catalog-aware local primary-source research, structured morphology, compound
  gloss resolution, and release-contract repairs, merged as
  `ce335266d989b40afebe398aeb39dbd2082d926a` after protected preview audit.
- **Phase 3 production binding / PR #39:** reviewed transform-version-6
  production binding and release records, merged as
  `2412ee4031b8bbef16f359879d4a8a4884a6e053` and deployed through the protected
  production workflow.
- **Commentary coverage correction / PR #40:** source-specific scalar identity,
  fail-closed section coverage, official content-shape parsing, and aligned
  public guidance, reviewed at `32441d99de673eccce0a57fd74801fb94db04944`
  and merged as `9f6aa128eeab663ef04a315ab0c14b8ae9a3376d`.
- **Release-record reconciliation / PRs #41–#42:** recorded the reviewed Phase
  3 production correction and reconciled the shipped structured-output train,
  merged as `7dc6ef9d6e0f3b76ff10384a2b3f6fed94270ef4` and
  `e9eb7a71088518040a2467d654b73e6470d064dd`.
- **Dormant CCEL parser hardening / PR #43:** standards-based, fail-closed
  parsing with strict request, result, snippet, URL, and resource budgets;
  public schemas and all rollout flags remained unchanged, merged as
  `2009b3ae41433af4a207f2c917c41238112c570c`.
- **CCEL coordinator stages A–B / PRs #44–#45:** created the dedicated
  non-public global-budget owner, then wired dormant public clients behind a
  separate coordinator flag; the dedicated owner gained no public route or
  `workers.dev` target, and no live CCEL request was enabled, merged as
  `6752480895421d290c4c3f95a1cb4130b8115f24` and
  `1377648c01593b848f625c056187530de2086832`.
- **Modern CCEL discovery contract / PRs #46–#47:** added the bounded v4
  primary-source contract behind three gates, then exposed only that contract
  in preview while leaving live search and coordinator execution disabled;
  production remains v3/local-only, merged as
  `1b13d5958d32835c3821498dfad52236cd5f3069` and
  `a763eac9df51727dae97a03d53a6b853128c0ca4`.
- **Honest UBS result window / PR #48:** `parallel_passages` structured schema
  v2 reports whether one private lookahead group was directly observed without
  returning, reconstructing, or enriching it, merged as
  `ccb2db182f61a6dd15df29aa270666425c1b70b4`.
- **Structured cross references / PR #35:** bounded, provenance-bearing v1
  output for `bible_cross_references`, merged as
  `d9b24eb2b7045b8d156b90be185c399a661c6f40`.
- **Structured donation configuration / PR #36:** conservative v1 public
  configuration output, merged as
  `551b599a12f4844915504ba5529066a1bbff7797`.
- **Structured donation verification / PR #38:** fail-closed v1 transaction
  evidence and coverage output, merged as
  `1d7369b1c232e9469abe5475d8e5f77cd22c9f13`.
- **Structured commentary / PR #37:** provider-evidenced coverage identity,
  rights and delivery provenance, and bounded v1 output, merged as
  `d395b3641eb00f6826eaba670c287f9a39dfa3da`.
- **Bounded parallel-text enrichment / PR #50:** fixed-budget text scheduling,
  bounded excerpts, per-target outcome identity, and executable remote audit,
  merged as `16e633bc70dbbea668caacf87f994a2536441092` and released through the
  protected production workflow.
- **Canonical custom domains / PR #51:** infrastructure-only canonical website
  and MCP routing with legacy compatibility aliases retained, merged as
  `989fe5a7cdb04823c46085289dd8653741e394f5` from reviewed source
  `01570c78289cd5a5aafa652fa8da1f9ea936a506`. Merge evidence alone does not establish a runtime deployment.
- **Classic-text structured output / PR #52:** bounded, storage-validated v1
  output for the curated local collection, merged as
  `9250bbd393ed99530e52ee656eee11fb8e841c7e` from reviewed source culminating
  in `ec2ae6480f372d2b8869592e51c199c66894508a`. Merge evidence alone does not establish a runtime deployment.
- **TBESH Meaning suppression / PR #53:** withheld the Online-Bible-derived
  Hebrew `Meaning` field while preserving safely sourced identity, form,
  morphology, lemma, and brief-gloss evidence, merged as
  `5588a1fdf2e4d8a4203aba0bba3eb3cdc205837e`.
- **Guarded CCEL readiness / PR #54:** shipped the protected operator and
  release architecture inertly, with production flags `000` and no live CCEL
  request, merged as `c3f4b8df82104eb7a32002e2ed820026a1d6dc4c`.
- **Guided CCEL date fallback / PR #55:** kept hosted-local date bounds exact,
  made the single guided external query explicitly unbounded by date, and
  added search-and-synthesis warnings. Production remained at flags `000` and
  made zero live CCEL calls; merged as
  `671a0f3fd632358f001dd5ac8e1721e32c09d39e`.
- **Catalog-capacity prerequisite / PR #56:** centralized the existing
  100-work and 2,000-section ceilings and replaced variable D1 scope binds
  with one JSON/`json_each` bind, without changing the hosted corpus or public
  behavior; merged as `427748f637a66b9faed05994c08d2d90209e186a`.
- **Protected CCEL secret workflow / PR #57:** shipped separate protected
  staging and promotion paths for the operator secret, but did not provision
  that secret, enable execution, or make a live CCEL request; merged as
  `38b9ad4940cb77e7672ac330662bfdbba82888a9`.
- **Historical section-key foundation / PR #58:** added the migration-free
  plan, verifier, and workflow guards needed to identify ambiguous legacy
  locators. PR #58 itself did not add a migration or change D1; a later owner
  decision approves its existing source-first targets for a future migration.
  It merged as `36daf0d6fa29b0354c8c83b11a5bc46b1ea2854b`.
- **UBS Hebrew semantics foundation / PR #59:** added source-free contracts,
  synthetic fixtures, capacity gates, and a non-executable draft schema. It
  did not vendor UBS artifacts, add migration `0004`, advance transform 7,
  change D1, or register semantic MCP behavior; merged as
  `f0c9e8a5f24f6164a4ebba74b53910a0049d3f81`. Required exact-head CI passed.
  Protected preview run `29566989144` successfully deployed Worker
  `cc0b798d-37ee-4438-8ff9-c7fffd21263f`; preview deployment authorization was
  then removed and verified revoked. Protected production run `29568524548`
  successfully deployed Worker `afaa3361-df99-4b38-9597-c9076e29ac83`.
- **Roadmap reconciliation / PR #60:** recorded the PR #56–#59 status,
  approved cursor direction, and bounded CCEL excerpt policy in this tracked
  roadmap only, merged as
  `552043fdfb6efd1f34990167fa5dd3c7fb48092c`. It changed no runtime,
  source, migration, or D1 state, but its normal protected production run
  `29574373701` deployed Worker `7affe60a-90e5-4588-9711-83ad589fbf51`
  against the existing production D1.
- **UBS semantic draft-contract hardening / PR #61:** corrected inactive,
  source-free semantic identity, result-window, cursor, evidence, alignment,
  Unicode, and byte-bound contracts, merged as
  `4add86f6453fb82d96426fb3b858d4a96be58c9c`. It did not vendor semantic
  artifacts, add migration `0004`, advance transform 7, alter D1, or register
  semantic MCP behavior. Its normal protected production run `29575501471`
  deployed the behaviorally inactive code as Worker
  `9faca1e3-0d64-4927-befc-d702e0d17707` against the existing production D1.
- **Edition-provenance foundation / PR #62:** added strict source-free work and
  edition rights/provenance contracts and adversarial checks, merged as
  `315ddb73d99bb8c93993344588ce74db12559d56`. It did not acquire corpus
  bytes, alter D1, or register a runtime surface. Its normal protected
  production run `29576509796` deployed the behaviorally inactive code as
  Worker `baecc989-5d88-4281-98d0-43c30465f6da` against the existing
  production D1.
- **Inactive Hebrew semantic-resolution seam / PR #63:** added the source-free,
  unregistered, trusted-alignment seam and its complete-evidence guards, merged
  as `e781a419f7d6c4ad9c403bc0dc83671d8d91bd88`. It did not activate a
  semantic provider, vendor source artifacts, add a migration, or change MCP
  behavior. Its normal protected production run `29578634873` deployed the
  behaviorally inactive code as Worker
  `96adff83-dd42-4604-b253-f135dbb7120c` against the existing production D1.
- **UBS semantic aggregate foundation / PR #64:** added a then-source-free,
  unregistered aggregate contract, merged as
  `e20132f63cf22fa54d3a4821807efbce93879ae8`. At that point it was a foundation
  only, not a public feature or deployment: it did not add semantic artifacts,
  migration `0004`, transform 7, D1 rows, runtime wiring, or an MCP surface.
  PR #96 later activated the released `original_language_study` v2 surface, so
  this entry records its historical foundation state, not a claim that the
  aggregate remains inactive today.
  Its GitHub deployment record `5490679777` moved from waiting to error when
  production run `29587993437` was cancelled before protected approval; the
  run had no steps, no Worker was deployed, and no Worker version was created.
- **Primary-source output hard cutover / PR #65:** released the same-tree
  production-v4/local-only and preview-v5/discovery-only profiles without a
  new tool, corpus body, or live CCEL execution, merged as
  `2af3c206b9d537a8bf9d29cad535db9664e9556e`. Protected production run
  `29596472550` deployed Worker `7453b578-08db-4c3e-a5e4-43ba38fc0abf` against
  the existing production D1 and passed its post-deployment black-box audit.
- **Server-validated parallel-passage cursor / PR #66:** released the v4
  continuation cursor hard cutover, including UBS-only continuation behavior
  and rejection of legacy/OpenBible controls with a cursor, merged as
  `b26bc518722733503e3601c4dee147e77ecae3b9`. Protected production run
  `29602026367` deployed Worker `59cd1385-8635-4823-9b7e-add61e01ecbe` against
  the existing production D1 and passed its post-deployment compatibility
  audit.
- **Inactive original-language-study v2 contract / PR #67:** added only
  synthetic fixtures and test-scoped draft contract/design checks, merged as
  `3480a8d42f3ad0cefcc181c7fae837a5d5ae3c9a`. It is not compiled or registered
  by either runtime, carries no source bytes, and changes no schema, migration,
  D1, Worker, or public MCP behavior. GitHub deployment record `5494097938`
  moved from waiting to error when automatic production run `29605213950` was
  cancelled before protected approval; the run had no deploy step and created
  no Worker version. Production remained on
  `59cd1385-8635-4823-9b7e-add61e01ecbe`.
- **Release-ledger reconciliation / PR #68:** documented the completed Phase 3
  releases through PR #67 only. It changed no runtime, corpus, D1, Worker, or
  deployment state, merged as
  `1ae5842747a5f4e14ce871fd3e45273f1e5e6e59`. Its automatic production run
  `29610768745` was cancelled with zero steps; no Worker was deployed.
- **Durable inactive-study guard / PR #69:** strengthened the test-only,
  synthetic `original_language_study` v2 packet guard. It does not change a
  public tool, prompt, resource, source artifact, migration, D1, or Worker,
  merged as `403cdfe9ad7564c1dab4e885d692899f7f9714fe`. Its automatic
  production run `29609784254` was cancelled with zero steps; no Worker was
  deployed.
- **Bounded parallel-passage cursor repair / PR #70:** repaired finite
  chapter-boundary parsing and Node/D1 continuation-cursor validation, then
  updated the guided workflow. Protected preview run `29618447214` deployed
  Worker `42ca956c-bf0b-46bf-bdcc-df0c56ef3eb5`; protected production run
  `29619813297` deployed Worker `e5a7db48-776c-460d-9309-d7d5a96d8f26`.
  The two production audits passed 22/22 and 11/11 assertions. It adds no new
  corpus, migration, or semantic UBS contract, merged as
  `ee9dd8fc65d7c97b46c63f22872b83d970e0fe2f`.
- **EEBO-TCP Norton acquisition / PR #71:** acquired and byte-locked the CC0
  1561 Norton translation source plus a normalization report and Gate 1
  evidence. It is not in SQLite, D1, the historical catalog, a resource, or
  an MCP response. Its future bounded `sectioned_only` publication requires a
  later successor transform and is not a present feature, merged as
  `f6888fc4dbee03a3ccdd20411d284318ea22a21b`.
- **Legacy production-host migration / PR #72:** established the then-current
  known-good remote baseline. It redirects the production
  `theologai.tjfrederick.workers.dev` host to `mcp.theologai.xyz` for ordinary
  requests (while preserving CORS preflight behavior); the exact documented
  abusive-poller IP-plus-user-agent tuple is rejected instead of redirected.
  The preview `workers.dev` host remains a direct compatibility endpoint.
  Protected deployment and audit produced
  production Worker `762485da-9e02-46a0-9777-e0d8743b9dbf` and preview Worker
  `8ed4ad1a-f45f-4cdc-a6de-5358f59b6d44`. The primary-source MCP contract is
  production v4/local-only and preview v5/discovery-only, with CCEL execution
  disabled in both environments. Merged as
  `72a8ee5eef9b909a373b085d1a4f193484ddfe8a`.
- **Historical compatibility evidence / PR #73:** checked in a source-first
  alias decision and ordering evidence only. It does not create migration
  `0005`, transform 8, rows, runtime behavior, or a deployment, merged as
  `7303f4cdaeab9061a8c0b956af56300df5657f34`.
- **Unsupported npm distribution / PR #74:** set `package.json` to
  `private: true` and recorded that npm publication and `npm pack` are not
  supported distribution paths, merged as
  `2190d5af8b3d04dd115a36758ae18d3335ca11ec`.
- **Pinned UBS Hebrew acquisition / PR #75:** vendored the approved two
  English UBS Hebrew v0.9.2 artifacts and notices under the conservative
  CC BY-SA policy, with acquisition verification. The packet remains absent
  from D1, runtime composition, MCP schemas, resources, and output; migration
  `0004` and transform 7 are still separately gated, merged as
  `cd1a72e7fdd00dec365952b71b770f03db42d4ed`.
- **CCEL canary observability / PR #76:** improved audit evidence for the
  separately gated live-preview path without enabling a provider request,
  merged as `a5fa03185661c4cf09c90c2544e79169efdcd7ab`.
- **Source-first compatibility compiler / PR #77:** prepared deterministic
  compatibility compilation against the approved aliases, without migration
  `0005`, transform 8, D1 changes, runtime registration, or deployment,
  merged as `ba171c0b2247aef55b92398546180770ddcaffc5`.
- **Norton sectioned-delivery preparation / PR #78:** prepared a bounded
  `sectioned_only` successor-transform contract for the acquired Norton source. It
  emits no catalog record, SQLite/D1 row, resource, or MCP output, merged as
  `bf59fa3b1ab19d5243ce1c5ee7bb08095badbf08`.
- **UBS Hebrew U2 preparation / PR #79:** added raw decoding and
  coordinate-attestation evidence for the acquired packet. Its semantic
  candidates remain inactive and unregistered; it does not add migration
  `0004`, transform 7, D1 data, or MCP behavior, merged as
  `a4b1a27f7acfce9ebd1432ca6db03a8df124a05c`.
- **Additional public-domain source preparation / PR #80:** acquired the
  approved Calvin, Aquinas III questions 73–83, and Augustine source packets
  with provenance/normalization evidence. They are not locally published,
  seeded, indexed, or exposed. Cyril remains blocked with zero normalized or
  published output pending reliable translator attribution, merged as
  `6c0ab39052864a3fc1f0628f98d10491fa431719`.
- **CCEL legacy body-reader retirement / PR #81:** removed the unreachable
  body-reading service and adapter. The bounded discovery adapter and its
  safeguards remain, but live execution is still separately gated; no CCEL
  body is fetched, mirrored, stored, or republished, merged as
  `abd1c39ffd37f121e5871e64c6b11bcd10d8d3c8`.
- **Roadmap and release-state reconciliation / PR #82:** aligned public
  documentation with the PR #72 deployed baseline and the later repository-only
  acquisition/preparation work, merged as
  `023804681d725e9600f3ff3dbfce347417c23eff`. It changed no Worker, D1 data,
  MCP behavior, or deployment state.
- **UBS Hebrew deterministic compilation / U3-T7 / PR #83:** completed the
  migration-free canonical semantic compiler, compact native-to-normalized
  bridge, content-free reproducibility audit, exact embedded rights/provenance
  notices, and full-corpus integrity checks. The complete semantic artifact is
  generated only in memory and remains untracked. This work is runtime-inert:
  it adds no SQLite/D1 materialization, migration `0004`, transform 7,
  composition-root registration, MCP behavior, or deployment. At that stage,
  local materialized capacity verification and separate owner authorization for
  migration `0004` / transform 7 were the next gates; M4A records their
  completed local-only successor below.

- **UBS Hebrew M4A local materialization (merged through PR #92):** completed
  migration `0004`, transform 7, local SQLite materialization, deterministic D1
  seed/import verification, and inactive Node/D1 aggregate adapters at that
  historical stage. The exact reviewed PR #92 head later materialized transforms
  7 and 8 in preview; PR #96 later bound the prepared production D1 and passed
  the public `original_language_study` v2 audit. `SOURCE.json` remains the
  historical acquisition-gate snapshot, not a release-state record.

Entries through PR #83 describe merged repository state. PR #83 remains a
foundation record, not by itself deployment evidence. The dated PR #96
deployment record used audit source commit
`ac4b5ed774302fbfc86bf846b6ee77a07beed456`, exact tree
`adf08edbf6bfcb14b9613354b2b8fb9f62ec8c16`, canonical endpoint
`https://mcp.theologai.xyz/mcp`, and server version `3.6.0`. Cloudflare
identity checks before and after the audit found the same sole 100% production
assignment—deployment `2d10d693-958e-47a6-ae24-81647679c2f6`, Worker
`7a3f5078-37bc-453e-bac7-a0743afd508a`, and D1
`theologai-production-20260723-a`
(`3f7faa0e-689f-47aa-a601-dc662db9a6cf`).

Protected production workflow run `30064214043` and GitHub deployment
`5583281706` historically linked the recorded source/tree to that Worker; the read-only
D1 compatibility check passed. Audit-evidence SHA-256:
`321053d510217c20a79bc4d42505d67623378c2360f30c2f078a150f5a8f39bf`;
identity-evidence SHA-256:
`a6959d24fb7f50a9848fe2d011f425894718471b8a0609e7833780a291721a44`.

The stateless `original_language_study` v2 production audit passed 11/11 cases
in 14 exchanges (initialization, initialized notification, `tools/list`, and
11 tool calls), with 180 seconds end-to-end, 30 seconds per request, 256 KiB
per response, and 1 MiB aggregate caps. Fixture SHA-256:
`dabe124580904c411f11484d2c25fbd30452201f6c6f8927c94c0f3f294204a7`.
Evidence retains sanitized metadata and hashes only, not tool output or source
text. PR #72 is the retained matched rollback record—not the active
binding—at merge `72a8ee5eef9b909a373b085d1a4f193484ddfe8a`, deployment
`a4697fd1-deda-4dae-a16c-635454218bc8`, Worker
`762485da-9e02-46a0-9777-e0d8743b9dbf`, and D1
`theologai-production-20260715-a`
(`c6535a4a-1953-4279-b277-7368445fc61a`).

> **PR96 broad MCP smoke — PASS:** Completed in 8.834 seconds. Sanitized
> `production-mcp-smoke-audit.json` evidence SHA-256:
> `f33680b7f9f0f2dfbc0df427bcf43d62fb07254d899a9b59a22d483d776a2e26`.
> It verified 26 MCP operations across 27 HTTP exchanges and 293,466 aggregate
> MCP response bytes, stateless with no retries or redirects. Pre/post identity
> was unchanged: deployment `2d10d693-958e-47a6-ae24-81647679c2f6`, Worker
> `7a3f5078-37bc-453e-bac7-a0743afd508a` (#88), and D1
> `theologai-production-20260723-a` (`3f7faa0e-689f-47aa-a601-dc662db9a6cf`).

> **PR96 deployment/audit tail — PASS_WITH_OBSERVATION_LIMITATIONS:** Two
> post-smoke unfiltered JSON Wrangler 4.107.0 tails were pinned to Worker
> `7a3f5078-37bc-453e-bac7-a0743afd508a` (#88) at requested sampling `0.999999`.
> Attempt 1: `2026-07-24T13:03:40Z`–`13:34:06Z`, raw 0600 5,634,265 bytes,
> SHA-256 `819ab5dbbca47719edb5a9292e41c54cd6c15d21488640023ad7e148a609617b`,
> 1,324 events. Attempt 2: `13:36:32Z`–`13:56:16Z`, raw 0600 3,603,881 bytes,
> SHA-256 `a56d25424fdeca4207e9039d0efeec5ee0d272d04fd924f0caa1d8bebd3f83f8`,
> 848 events. Combined command time was 50m10s; observed event-span 49m29.544s.
> Two automatic reconnect warnings and a maximum uninterrupted segment of about
> 19m12s mean this is neither a continuous 30-minute observation nor an
> exhaustive/global request count. Wrangler tail authoritatively cannot provide
> a request total: 2,172 observed events = 2,167 ok + 5 separately classified
> client cancellations; 0 observed 5xx, 0 429, 0 exceptions, 0 error logs, 0
> truncated events, and 0 unexpected release errors. Raw captures are private
> and unpublished because they contain request metadata. Final authoritative
> identity after each: source `ac4b5ed774302fbfc86bf846b6ee77a07beed456`, tree
> `adf08edbf6bfcb14b9613354b2b8fb9f62ec8c16`, deployment
> `2d10d693-958e-47a6-ae24-81647679c2f6`, Worker #88 above, D1
> `theologai-production-20260723-a` (`3f7faa0e-689f-47aa-a601-dc662db9a6cf`),
> sole 100%; identity SHA-256
> `a6959d24fb7f50a9848fe2d011f425894718471b8a0609e7833780a291721a44`.

- **Phase 3 release-state reconciliation / PRs #109–#113:** completed
  repository-only milestones after the PR #108 cutover. PR #109 records that
  cutover; PR #110 aligns provider-neutral CCEL audit readiness; PR #111 adds
  inert canary transaction infrastructure; PR #112 records synthetic
  original-language context-capacity evidence; and PR #113 records provisional
  Norton capacity evidence, still subject to local and release gates. Production
  runs for PRs #109–#113 were cancelled and preview jobs skipped, so none makes
  a Worker, deployment, remote-D1, binding, corpus, or runtime claim. At the
  reconciliation cutoff immediately after PR #113, `main` was
  `2f12262c9a37d3588bee9b5071954823c15cbd12` (tree
  `9922aedb74c690e7a3fcb926b3d621f28fa44535`), and that revision was not
  deployed. At that cutoff, preview remained
  PR #107 head `1105b75cd8537632bdb20e598092f6ba94a6adc0`, deployment
  `5e812152-355b-4a5f-a123-2485e89f1550`, Worker
  `06b9a603-8339-42b6-a246-ef9238563043`, and D1
  `62b871a6-5b4d-4d9b-8f52-301f6c878f48`, with v7/discovery-only behavior and
  CCEL execution disabled before adapter, coordinator, or fetch. PR #123 has
  since superseded that preview assignment with deployment
  `4108d59a-4092-4389-824c-fa3820ab66f6`, Worker
  `70bbbecf-3fe6-4a04-8c34-babc3df09ad0` (#144), and schema-`0009` D1
  `74f456e2-6951-4003-bb6f-91951342bf8f`. Its immediate same-D1 predecessor
  is PR #122 deployment `13393917-fa91-4afc-aeaf-2809db6701a2`, Worker
  `b2c62527-5759-4c1d-a9a3-8c1d43dddabe` (#142). Production
  remains PR #108 merge `8da99fd0a161b90a4bd90ab29bde1abf796b3bf6`, deployment
  `3d7489d9-7b48-4ad0-bdc6-95ffbda53bd8`, Worker
  `291f3292-3fa9-44fc-bf6f-b68fd2f4cef6`, and D1
  `53211f50-a893-4b4c-be1e-bc625a595dc7`, with v6/local-only behavior and
  CCEL execution disabled. The retained PR #101 rollback identities remain
  unchanged.

## Shipped Phase 3 release train

The following component slices were integrated, reviewed, and shipped through
PR #21. Their stacked PRs #14–#20 are closed as superseded review vehicles:

1. **PR #14 — bounded CCEL search adapter.** Defensive live-search transport,
   rights notices, budgets, caching, circuit behavior, and feature gates. The
   adapter was retained as inactive future-provider architecture and was not
   advertised or reachable through the production public MCP schema shipped by
   PR #21. Preview later exposed a non-executing v4 contract through PR #47.
2. **PR #15 — D1 materialization identity.** Distinguishes schema compatibility
   from the exact materialized corpus. Production was cut over to a freshly
   materialized replacement rather than mutating the predecessor database.
3. **PR #16 — exact Strong's identities.** Preserves canonical and extended
   OpenScriptures/STEPBible identifiers without lossy four-digit coercion.
4. **PR #17 — local primary-source research.** Adds the bounded
   `primary_source_search` query-plan workflow and resolvable local result
   locators. External discovery remains future work.
5. **PR #18 — UBS runtime foundation.** Adds strict repositories, provenance,
   source integrity, and source-attested parallel-group domain contracts.
6. **PR #19 — UBS D1 materialization.** Adds deterministic relational export,
   import verification, readiness identity, and Worker repository support.
7. **PR #20 — public UBS cutover.** Makes complete source-attested UBS groups the
   unconditional default, with bounded structured output. Legacy curated edges
   and OpenBible.info evidence remain available only through explicit separate
   selectors; raw UBS alignment is opt-in.
8. **Integrated language-study slice.** Added `original_language_study`, a
   context-first workflow for one token in one verse, with morphology,
   source-separated lexical evidence, provenance, and interpretive limits.

The server advertises eleven tools and six guided prompts. All eleven tools
have versioned structured contracts while retaining Markdown compatibility.
`classic_text_lookup` preserves its four existing modes while adding explicit
bounded result windows. Its catalog is a metadata summary of the complete local
work inventory, with unsized structured locators, no body reads, and no native
catalog links. Directly selected work and search resources retain exact UTF-8
sizes; section directories use unsized locators and cap native links at 32.

Before the hosted inventory reaches 100 works or a work reaches 2,000 sections,
explicitly revisit the current complete-result contracts. The v1 implementation
fails above either ceiling and must not silently truncate or introduce
pagination under its complete-inventory semantics.

The structured-output release ledger is:

- PR #35: production run `29436689148`, deployment `5461346778`, Worker
  `24da1fd6-7a99-447e-86d4-17571d901b09`; coordinator 9/9 and independent
  10/10 audits, with no findings.
- PR #36: production run `29441298979`, deployment `5462262765`, Worker
  `b10427f0-9692-45ec-9089-e3027be58805`; coordinator 7/7 and independent
  23/23 audits, with no findings.
- PR #38: production run `29448002771`, deployment `5463551874`, Worker
  `e0371eb4-05c6-4415-b479-b01ac2630be0`; coordinator 11/11 and independent
  94/94 audits, with no findings.
- PR #37: production run `29451333738`, deployment `5464194228`, Worker
  `9d2b757b-8b9b-4318-b09d-14f62815bf82`; coordinator 73/73 and independent
  91/91 audits, with no P0-P3 findings.

Each release retained production D1 `theologai-production-20260715-a`
(`c6535a4a-1953-4279-b277-7368445fc61a`), passed strict readiness as `ready`,
and performed zero readiness writes. Live CCEL discovery remains intentionally
disabled; only preview exposes its non-executing v4 contract.

PR #47's exposure-only preview audit recorded 91 fresh requests and 126
assertions with no P0–P3 findings; its production control recorded 38 requests
and 70 assertions with no P0–P3 findings. PR #48's preview audit recorded 30
fresh requests and 73/73 assertions, and its production audit recorded 16
fresh-session requests and 65/65 assertions, all with no P0–P3 findings. The
production audit confirmed the parallel-passage v2 sentinels and exact preview
parity except for the intended preview-v4/production-v3 primary-source delta;
it made no CCEL request, chain RPC, limiter probe, or mutation.

PR #50 protected production run `29527760541` and GitHub deployment
`5479150556` produced Cloudflare deployment
`5822242e-d0bf-43a9-bbbc-0ec7d6edd180` and the production Worker above at
100%. Its targeted text audit passed 44/44 assertions, protocol/inventory/CCEL
passed 9/9, and HTTP/CORS/negotiation/under-budget rate behavior passed 19/19:
72/72 total with no P0-P3 findings. Production retained rate namespace
`361201` at 120/60 and preview retained namespace `361202`; no D1 binding or
CCEL flag changed.

## Shipped Unicode correction release

PR #27 corrects pinned-source Unicode artifacts in the biblical-language corpus
without broadening the interpretation contract. Its exact-source and generated-
artifact reproduction checks passed. A fresh transform-version-4 D1 database
passed the complete readiness contract before protected production deployment.

The release preserves eleven advertised tools, six guided prompts, local-only
primary-source evidence, disabled CCEL discovery, and the existing public MCP
contracts. Preview has passed the targeted Unicode audit across all nine
corrected Strong's entries, 237 corrected morphology cells, and 11 affected
parallel-passage cases, plus sampled checks of the remaining MCP surface.
Production then passed the corresponding bounded post-deployment audit.

## Shipped integrated Phase 3 release

The integrated release replays the reviewed original-language usage and
catalog-aware primary-source work onto the PR #27 production baseline. Its four
core feature commits are `2c2a29a`, `eccfad4`, `1b95201`, and `2506413`; the
release also requires the downstream Unicode-manifest preservation fix
`a1c9da3` and source-lock synchronization `e8282c3`. It adds schema
`0003_original_language_usage`, occurrence and distribution evidence with
keyset pagination, progressive original-language output levels, and curated
catalog scope for primary-source research. The separate `e6f7f7f` commit
reconciles release documentation for this candidate.

This transform-version-6 release merged through PR #34 and was released to
production through the reviewed PR #39 binding cutover. The 2026-07-14
protected preview used the fresh preview database
`theologai-preview-20260714-a`, migrated through schema 0003, populated from all
36 manifest seed files, and verified by the strict read-only remote readiness
gate. Its whole-D1 identity
`c334b4b91c3a7c334a9425937c7f99473f27014ddae6cea377ee38bd578a6707` and scoped
usage identity
`c3600bb55da75aa600f8c97885efa7d58a3e8c29c3fcc6445a553091011beabd` are
verified for the prepared corpus. An initial protected preview deployment
occurred on 2026-07-14 from commit `a660c97`, producing Worker version
`e86fb87e-8ace-4972-a8a2-dba9682a6a55` with
`theologai-preview-20260714-a` bound. Black-box audits found guided-workflow,
Hebrew morphology interpretation, historical
presenter/search/browse, and derivation-output issues. Corrective application
commit `4760dbd` passed all required
CI checks and Verify Pins, then protected run `29354086467` / job `87160929896`
deployed it on
2026-07-14 as Worker version `5dd1fa0c-343c-4af4-83e6-b65003fb51c4` with the
same D1 database. Targeted and independent full-surface black-box re-audits
found no P0-P2 issues and confirmed all previously identified P0-P2 release
findings were fixed. This is the audited corrective application evidence and
does not predict the Worker UUID produced by any later deployment. At that
point, the immediate preview rollback pair was PR #34 Worker version
`ab270f0b-2627-4057-a182-a66cd750b118` with unchanged D1
`theologai-preview-20260714-a`. Retain the verified PR #27 Worker version
`734aec3b-d6c3-456b-a203-c7f940a2d081` with
`theologai-preview-20260713-c` as older matched rollback history, and retain
`theologai-preview-20260712-b` with Worker version
`3c8ad7ef-50ed-42a7-9c71-2ac8c2dd6d7f` as still older matched rollback history.
PRs #28 and #29 are closed as superseded by PR #30.

The owner-authorized deletion of unused legacy database `theologai-db-preview`
(`f9f415e1-219b-4d17-bcf5-33a8abad02fa`) was completed on 2026-07-14. The owner
later authorized deletion of only `theologai-preview-20260710-a`
(`3d010946-b530-4c7e-9e21-a900ff3c21a2`), completed on 2026-07-15. No other
database deletion is authorized. The corrective preview gate is complete.
Protected production workflow run `29418476587` deployed exact PR #39 merge
`2412ee4031b8bbef16f359879d4a8a4884a6e053` as Worker version
`a74f0848-5b68-4d7a-834e-aa3221ebda3b` at 100%, bound to
`theologai-production-20260715-a`. The post-deployment readiness result was
`ready` with zero writes, and the bounded audit recorded only the commentary
P2 subsequently corrected and released through PR #40. The corrective preview
and production releases both passed 15/15 coordinator and 27/27 independent
audits with no P0-P3 findings while retaining their existing D1 bindings.

### Integrated research-output follow-up (shipped)

PR #34 merged as `ce335266d989b40afebe398aeb39dbd2082d926a`; its reviewed head
was `6467a93da84c095f4fe32a253d8ba816be8cb8c2`. Every production deployment
and audit artifact must match the binding-cutover head derived from that merge.
Component PRs #31-#33 are superseded review vehicles rather than independent
release units. Combined local verification and required GitHub checks passed,
Sol approved the combined integration, and protected preview run `29379359308`
plus independent black-box audits found no P0-P2 release findings. PR #39 then
completed the separately reviewed D1 binding cutover and protected production
gate recorded above.

The integrated local-only application release upgrades
`primary_source_search` to v3 without adding a tool, migration, corpus body,
live CCEL path, configuration, or deployment change. It adds relevance and
deterministic round-robin work-diverse selection, limit-plus-one result-window
evidence, and the listed metadata-only `theologai://primary-sources/catalog`
JSON resource. Guided topic and creator surveys use work diversity; exact-work
location uses relevance; creator scopes remain separate and exact-resource
reads remain mandatory.

The public v3 input, output schema, structured result, and Markdown are strictly
local-only. Dormant external-provider adapters, service types, feature flags,
and composition wiring remain internal and unchanged for a separately reviewed
future rollout.

This slice preserves creator roles, routing-only alias policy, incomplete
edition provenance, unestablished catalog rights status, canonical fail-closed
section locators, and backward-compatible local research behavior while
intentionally removing inert external-provider boilerplate from the public
Markdown. Local protocol, parity, integrated-review, CI, preview-audit,
production-binding, and production-audit gates are complete. The production
audit's sole P2 commentary-coverage finding was corrected and released through
PR #40, with clean protected preview and production audits.

The same release adds v1 structured output for
`bible_verse_morphology`. Its bounded `words[]` retain exact source order, raw
morphology codes, nullable conservative expansions, and distinct provenance
links for the pinned STEPBible morphology and lemma sources. Guided word study,
passage exegesis, and translation comparison prefer that structure while
preserving Markdown fallback and the single-verse input boundary.

Direct `original_language_study` English targets now also resolve aligned
prefix/suffix gloss segments such as `heavens` within `the/ heavens`, while
remaining fail-closed for ambiguous candidates. No corpus rows or source data
were changed by that application-layer correction.

### Structured cross-reference follow-up (shipped)

This modern-output slice adds a v1 object-root contract for
`bible_cross_references` without changing its Markdown. It distinguishes the
caller's requested reference from the canonical verse actually queried,
materializes effective query defaults, preserves raw OpenBible.info vote order
and source-reference tie-breaking, and marks every result as a discovery lead
with relationship classification and directionality unspecified. Positions
and result windows are bounded, totals are scoped to the requested vote
threshold, and every response—including an empty result—carries the exact
checksum-pinned OpenBible.info snapshot provenance. It changes no corpus rows,
SQL semantics, migration, configuration, or deployment behavior.

### Structured donation-configuration follow-up (shipped)

This bounded modern-output slice adds a v1 object-root contract for
`donation_config` while retaining the legacy Markdown. It exposes the existing
public donation page, recipient, and configured asset values in their existing
display order, includes a machine-readable marker that this order is not a
ranking, and distinguishes native assets from tokens with a structurally
enforced null-or-exact contract address. It states that donations are voluntary
and do not affect feature access. The contract does not rank assets or claim price, liquidity, bridging,
or wallet support. It changes no verification behavior, chain configuration,
secret, migration, D1 state, or deployment setting.

### Structured donation-verification follow-up (shipped)

`verify_donation` now pairs its legacy Markdown with a conservative v1 object
contract. It reports exactly Ethereum, Base, and Radius checks; distinguishes
complete, partial, and unavailable provider coverage; and correlates each of
the seven classifications with a transaction outcome and a single verification
boolean. Only status-relevant transfers are returned, capped at 100 after all
eligible transfers are classified so the exact pre-cap total and truncation are
known. Supported amounts are asset-decimal values; unsupported amounts remain
raw base units. Explorer links are generated only from chain-specific
allowlists. Unknown, duplicate, missing, or mismatched chain evidence fails
closed. A successful receipt means only
`receipt_observed_no_confirmation_depth`, not confirmation depth or finality.

### Structured commentary follow-up (shipped)

`commentary_lookup` now pairs its byte-compatible legacy Markdown with a v1
object-root result. Coverage is carried from provider parsing into the service
as explicit identity evidence rather than inferred from the requested
reference. The shared commentator catalog drives provider IDs, aliases, public
coverage guidance, tool enums, and work rights. Its schema makes Matthew Henry
and Keil-Delitzsch exact-verse results impossible, permits John Gill exact
results only with a genuine provider `verseNumber`, and permits JFB, Clarke,
and Tyndale exact results from `verseNumber` or a `number` on an entry explicitly
typed as `verse`. Commentary text is labeled `text/markdown`; exact work
provenance remains separate from unpinned HelloAO delivery provenance. The
retrieval contract says `remote_cached_or_live` because the adapter uses a
process-local one-hour cache and does not expose per-result cache status. The
adapter fails closed unless HelloAO's response container matches the requested
work, book, and chapter, and structured retrieval reports the validated
provider corpus SHA-256 without treating it as edition provenance. Scalar
absence remains an actionable chapter-oriented tool error with no structured
content, while malformed or contradictory provider evidence fails closed.

## Release gates

1. Classify the cumulative change against accepted production. Run the required
   CI checks and verify the exact candidate tree.
2. For an application update, keep the serving database. For changed data or
   schema, prepare one isolated D1 and verify it fully on preview. An existing
   verified preview candidate can use the bounded continuity check when its
   contents, schema, ledger, identity and write history are established.
3. Authorize preview with `deploy-preview` on the ready PR, approve the protected
   environment and verify the hosted Worker. Preserve the accepted tree at merge.
4. Promote the accepted bundle and database under separate production approval.
   Verify both MCP protocol versions and final routing. Retain the previous
   production Worker and D1 as the matched rollback pair.

The [deployment procedure](ci-reliability/SIMPLER-DEPLOYMENT-PLAN.md) defines
the checks and the [operator runbook](OPERATOR-CORPUS-PROOF.md) covers proof
reuse, custody and cumulative budgets.

## Historical planning and completed milestones

The following planning snapshot is retained as dated evidence. Its present-tense
candidate descriptions and sequencing reflect earlier milestones; use the
current delivery status and next-work sections above for today's backlog.
Historical rollback records do not authorize a rollback.

- The migration-free catalog-capacity prerequisite shipped in PR #56; retain
  its centralized 100-work and 2,000-section ceilings and single D1-safe
  JSON/`json_each` scope bind. The approved UBS artifacts, decoder, coordinate
  evidence, deterministic U3-T7 compiler/bridge/audit, and M4A materialization
  and seed verification are complete. PR #96 has now deployed the prepared
  production D1 and passed the `original_language_study` v2 audit recorded
  above. Preserve the 32-source provenance cap as a pack-sizing check; do not
  use the historical local-only wording as a claim about the active release.
- PRs #61–#64 and #67 complete the planned inactive semantic and provenance
  foundations: source-free semantic contracts, the unregistered Hebrew
  resolution and aggregate seams, edition/provenance contracts, and a
  synthetic-only v2 `original_language_study` design. They do not license or
  vendor UBS semantic data, acquire corpus bytes, alter D1, or register a live
  schema. The original-language surface decision is resolved: extend the
  existing `original_language_study` tool and keep the tool inventory stable;
  do not register a new tool.
- The v4 `parallel_passages` cursor hard cutover is released and audited in PR
  #66. It preserves UBS-only continuation behavior, rejects legacy/OpenBible
  controls when a cursor is present, and retains `includeText: false` as the
  existing default. Any future workflow or prompt change remains a separate
  slice rather than another cursor implementation.
- Historical PR #108 production v6/local-only was deployed from merge
  `8da99fd0a161b90a4bd90ab29bde1abf796b3bf6` by protected workflow
  `30496350408` as deployment
  `3d7489d9-7b48-4ad0-bdc6-95ffbda53bd8`, Worker
  `291f3292-3fa9-44fc-bf6f-b68fd2f4cef6` (#98), and D1
  `theologai-production-20260729-transform11-a`
  (`53211f50-a893-4b4c-be1e-bc625a595dc7`). Historical core passed 8/8,
  Transform-11 spine passed 10/10, original-language passed 11/11,
  primary-source edge stabilization matched on attempt 4 and remained stable,
  and the independent post-release review returned `SHIP`. The PR #101
  production assignment is retained for rollback: deployment
  `71b76d24-bf5f-490e-adc4-31cf63fb046e`, Worker
  `bae58cd3-cad7-4663-879d-408accf061b0` (#96), and D1
  `theologai-production-20260728-hierarchy-a`
  (`f93c3b02-a0bd-4ca1-9697-8ecb4bcf9395`). The retained PR #101 preview
  predecessor was deployment `070b292b-0bae-400a-b983-3d72157b5a96`, Worker
  `bd722b69-2e2c-4d8d-b42b-617e8caba13d` (#130), and D1
  `theologai-preview-20260728-hierarchy-a`
  (`51890e12-1c3f-421f-b661-9a5ea9637e43`). PR #107 deployment
  `5e812152-355b-4a5f-a123-2485e89f1550`, Worker
  `06b9a603-8339-42b6-a246-ef9238563043` (#140), and D1
  `theologai-preview-20260728-transform11-a`
  (`62b871a6-5b4d-4d9b-8f52-301f6c878f48`) are an earlier retained
  predecessor. In the dated PR #123 record, preview served deployment
  `4108d59a-4092-4389-824c-fa3820ab66f6`, Worker
  `70bbbecf-3fe6-4a04-8c34-babc3df09ad0` (#144), and schema-`0009` D1
  `theologai-preview-20260811-schema0009-a`
  (`74f456e2-6951-4003-bb6f-91951342bf8f`) with the v7/discovery-only
  contract; its immediate same-D1 predecessor is PR #122 deployment
  `13393917-fa91-4afc-aeaf-2809db6701a2`, Worker
  `b2c62527-5759-4c1d-a9a3-8c1d43dddabe` (#142). CCEL execution remains
  disabled before adapter, coordinator, or fetch. The schema-`0008` production database was
  unbound when remote readiness and Transform-8/9 authority audits passed and
  Transform-10 normal-corpus exclusion predicates proved hierarchy,
  publication, and Aquinas-lineage rows empty. Protected workflow
  `30401732957` later proved that exact binding and passed the production
  primary-source, original-language, and historical-core audits. This is not
  hierarchy/publication activation.
  Prospective corpus work remains limited to
  explicit searched/read/deferred coverage semantics and future
  edition/provenance fields; it is not a rollout of evidence already present
  in current schemas. Any corpus release remains a **pending rights and release
  decision** and must preserve CCEL-disabled behavior during protected audit.
- The historical source-first aliases are authoritative. The exact preview
  release materializes migration `0005` / transform 8 after its `0004` /
  transform 7 prerequisite and activates historical compatibility in preview
  repositories. The existing `classic_text_lookup` therefore exposes the
  Baltimore hard cut and canonical/legacy resolution: no new tool is
  registered, but preview output changes. `productionObservedTarget` remains
  null and Node `.get()`/D1 `.first()` remain
  `unordered_no_compatibility_proof`. PR #96 supersedes the earlier statement
  that production lacked the prepared D1; its public v2 audit is bounded to
  `original_language_study` and does not broaden this historical claim.
  Norton and the separate Aquinas acquisition packet need later successor
  transforms and release approvals; neither is a Transform 9 member. Cyril
  remains a zero-output blocked source until translator attribution is
  established.
- Review a bounded, discovery-only public rollout of the retained CCEL search
  adapter. The owner accepts free, donation-independent discovery with at most
  five short, attributed 240-character provider snippets and clean links, with
  no full-content scraping, body retrieval, mirroring, hosting, republication,
  or durable CCEL content storage. This product approval does not claim CCEL
  separately licenses snippets. Applicable authorization, operational, and
  terms boundaries remain release gates.
  Because CCEL cannot enforce composition-year bounds, the owner approved a
  guided broad topical fallback: retain exact year bounds on hosted-local
  queries, omit them from the one external call, and warn at search and
  synthesis that CCEL results cannot establish membership in the requested
  historical period. Direct CCEL-plus-year tool input remains fail-closed as
  `unsupported_filter` before adapter or coordinator admission.
  Immediately before any live preview canary, recheck the current CCEL search
  interface, robots guidance, copyright policy, and operational/terms boundary;
  record that evidence and repeat the owner decision. Until then preview stays
  `100`, production stays `000`, and neither environment may make a CCEL
  request.
- Expand the local primary-source corpus with rights-reviewed, freely
  redistributable editions and explicit edition provenance. Transform 11 is
  the current checked-out candidate: it activates the two PR #105 historical
  spine packs alongside the core eight for an exact 35-work catalog
  (17 legacy plus 18 reviewed editions), 43 source artifacts, and 1,057
  reviewed sectioned sections. It adds no migration, hierarchy, publication,
  alias, CCEL, or MCP-tool change. PR #107's checked-in preview target was the
  prepared ENAM candidate
  `theologai-preview-20260728-transform11-a`
  (`62b871a6-5b4d-4d9b-8f52-301f6c878f48`): its exact 49-file,
  1,630,259-row seed, readiness, Transform-8 authority, and complete
  Transform-11 authority audit passed. Protected preview run `30419373527`
  then deployed exact PR #107 head
  `8dd6b4fa306b8f9412c1a08207261ea34d477f37` as deployment
  `f5ef7a40-1b4b-4120-a1bb-70b33630b4a6`, Worker
  `83b1ec5f-3b0d-4388-8c0b-e017076442dd` (#134), with that exact preview D1
  at 100%. Its protected original-language and historical-core audits passed;
  the 84-exchange ten-work black-box audit and its separate 12-exchange
  pagination/cursor audit passed, with evidence hashes
  `1b56d093b298f41a7845b6c328dbf63ade72ca8fdf8cf82bc68004defaa09a05` and
  `aedef2ffffe6d3de04a5c341a09f137df7abc0d90cee11929ee988fb90f95080`.
  Revocation run `30420256210` then passed after removal of the
  `deploy-preview` label. Production was unchanged by that preview release.
  The checked-in root production binding selected the initially unbound ENAM
  Transform-11 candidate
  `theologai-production-20260729-transform11-a`
  (`53211f50-a893-4b4c-be1e-bc625a595dc7`), prepared once from merge
  `501ae7840a71ceb589dc3b1ae9863aef83e3586f`, exact tree
  `dec0f2d66779e6126b3ddb02e74304b97293c67f`, and the exact reviewed 49-file,
  1,630,259-row seed with corpus identity
  `29a4a7faec2a960f06bfc026a319df8c08b495bb7ad82831fb62d3a3586643a4`.
  Primary readiness, Transform-8 authority (`1/12/12` pages), and full
  Transform-11 source-pack authority (`1/1/1/1/1/1/133/17` pages) passed.
  Protected PR #108 workflow `30496350408` subsequently deployed
  `3d7489d9-7b48-4ad0-bdc6-95ffbda53bd8`, Worker
  `291f3292-3fa9-44fc-bf6f-b68fd2f4cef6` (#98), bound to that exact D1.
  Historical core passed 8/8, Transform-11 spine passed 10/10,
  original-language passed 11/11, edge stabilization matched attempt 4 and
  remained stable, and independent post-release review returned `SHIP`.
  Preserve the PR #101 Worker/D1 pair above for rollback. The integrated
  Transform 10 Aquinas
  hierarchy is local-only and unpublished. Its present packet ends at Tertia
  question 90 and contains no Supplement, so Transform 11 gives it no
  document/catalog/search/resource/runtime/D1 projection. A future Aquinas
  release requires a separate coverage decision and must re-prove conservation,
  search quality, compatibility, and headroom. Do not mirror or republish CCEL
  transcriptions without edition-specific rights.
- PR #96 historically deployed a prepared production D1 and passed the bounded
  `original_language_study` v2 audit. Future original-language work for
  beginners and readers of Greek or Hebrew must preserve the existing UBS
  Hebrew v0.9.2 source boundary (PRs #75 and #79), rather than select another
  semantic-domain source. Evaluate MACULA discourse/context evidence only after
  a separately reviewed scope decision.
  The owner approved a hard cutover that withholds the TBESH `Meaning` field,
  which derives from Online Bible material whose source notice says permission
  should be obtained before project use. Exact identities, forms,
  transliteration, morphology, lemma, and Tyndale-created brief glosses remain,
  with explicit unavailable-evidence disclosure and no fabricated replacement.
  The separately CC BY 4.0 STEPBible morphology evidence remains usable on its
  own.
- Evaluate section-span commentary only where provider coverage can be stated
  honestly; never relabel a section anchor as an exact verse range.
- Continue modern MCP output improvements tool by tool when a stable structured
  contract materially helps agents, retaining backward-compatible Markdown.
- **Phase 3B.0 closure (C1 + C2) is complete.** The protected, read-only
  [production rollback rehearsal](PRODUCTION-ROLLBACK-REHEARSAL.md) for the
  fixed PR #108 matched pair passed as run `33274529784`, attempt `1`, from
  `main` at `833c0b1`, with `deployment:false`, no GitHub deployment, all exit
  statuses zero, and `trafficMutation=false`, `d1Mutation=false`,
  `previewMutation=false`. It proves dry-run compatibility only, not failover.
  The active D1, immediate same-D1 Worker predecessor, and two newest
  cross-schema generations remain retained; deletion is never automatic and
  requires the documented fresh-rehearsal, no-binding,
  reconstruction, compatibility, and exact-owner gates. No cleanup is
  authorized. The 3B.1 dual-era MCP modernization is complete: protected
  preview run `33441596793` and production run `33443530427` passed against the
  same tree, with no D1 binding, schema, or data mutation. That milestone set
  3B.2 historical research as the next work. See the [Phase 3B plan](PHASE-3B-PLAN.md)
  for subsequent delivery and provider status.
- Revisit the parked public-edge traffic issue: a Frankfurt/AWS client has
  generated sustained anonymous production invocations. The custom domain and
  ordinary-request PR #72 legacy-host redirect are already deployed. Any
  further `workers_dev` disablement, change to the exact abusive-poller tuple
  rule, or narrowly scoped WAF control remains separately gated; no Access,
  hostname, WAF, or limiter change is currently approved.

## Durable guardrails

### Architecture integrity program — Train 0 / PR 1 compiler ownership complete

Train 0 / PR 1 establishes compiler-boundary and test-topology ownership only:
strict noEmit projects cover maintained Node/Vitest, script-test, Worker
Workerd, and coordinator Workerd roots exactly once, while runtime and release
projects retain their existing owners. This train does not change `src/**`,
schemas, corpus, migrations, generated data, runtime configuration, or public
MCP contracts. Its compiler-ownership work is complete; later trains are
sequencing notes only until separately reviewed and are not active release work.

### Architecture integrity program — Train 0 / PR 2 canonical type authority complete

Train 0 / PR 2 owns the canonical-type slice: deletion of the retired
`src/types/index.ts`, cleanup of canonical imports, the static authority guard,
and the corresponding documentation and topology record. The current
implementation is complete and guardrail-only: `src/kernel/types.ts` owns
general shared request/result/tool contracts, specialized kernel files retain
their bounded contract families, and `src/kernel/index.ts` remains a
convenience barrel only. PR 2 does not change runtime behavior, schemas, corpus,
migrations, generated data, runtime configuration, or release identity, and it
does not activate, repair, execute, or typecheck quarantined tests.

### Architecture integrity program — Train 0 / PR 3 application-owned provider ports complete

Train 0 / PR 3 establishes application-owned provider ports for Bible,
commentary, and primary-source search, removes adapter-owned service contracts,
and enforces a zero-allowlist service-to-adapter dependency guard. The current
implementation is complete and preserves provider behavior, error strings,
CCEL gates, ordering, notices, and public contracts. It does not change runtime
behavior, schemas, corpus, migrations, generated data, runtime configuration,
or release identity, and it does not activate, repair, execute, or typecheck
quarantined tests.

### Architecture integrity program — Train 0 / PR 4 service-owned v2 context port complete

Train 0 / PR 4 makes the original-language study v2 application context
service-owned: `OriginalLanguageStudyV2ContextPort` and its authoritative
context live under `src/services/languages/`, while the kernel retains the
target-independent v2 request, result, cursor, and proof primitives. It also
enforces an inward-only local kernel dependency boundary, preventing kernel
imports from resolving into services, adapters, or composition roots. The
implementation preserves existing shapes and runtime behavior; it does not
change schemas, output bytes, formatting, errors, tool registration, corpus,
migrations, generated data, runtime configuration, or release identity.

### Architecture integrity program — Train 0 / PR 5 service presentation boundary complete

Train 0 / PR 5 separates the original-language study v2 application result
from its public presentation. The language service now returns the resolved
request, complete v1 domain result, and completed semantic evidence; a
stateless presenter owns the existing closed packet, truthful byte accounting,
and Markdown assembly. A zero-allowlist compiler-API guard covers every
maintained `src/services/languages/` import form resolving into presenters or
formatters. This is intentionally scoped to the language-service edge, not a
claim that every service is presentation-free: the historical
`LocalPrimarySourceSearchProvider` formatter call remains to preserve exact
local-resource sizing and identity behavior. Runtime behavior, public schemas,
output bytes, corpus, migrations, generated data, runtime configuration, and
release identity remain unchanged.

- Production and preview D1 bindings are distinct and managed through protected
  workflows. Deployment never migrates or seeds remote D1.
- Readiness requires schema and exact corpus/materialization identity. Do not
  weaken it merely to make an older database pass.
- Code rollback and D1 rollback are independent. Use a compatible matched pair
  of Worker code and database state.
- Historical public-domain text may be published when transcription provenance
  is uncertain, but that uncertainty must be disclosed; a third party's
  particular transcription is not assumed redistributable.
- CCEL execution remains inactive. Production is deployed v6/local-only;
  preview is deployed v7/discovery-only with CCEL execution disabled before
  adapter, coordinator, or fetch. A future live discovery rollout
  requires the explicit owner policy decision above and separate review, and
  must not become crawling, catalog mirroring, body republication, or permanent
  storage. The legacy CCEL body reader is retired; the retained discovery
  adapter remains bounded and inactive. Date-fallback contract work does not
  change any rollout flag or authorize a live request.
- Public Ethereum RPC endpoints are light-use defaults, not an uptime SLO.
  Donation verification remains fail-closed.
