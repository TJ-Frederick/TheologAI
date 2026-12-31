# TheologAI — Development Guide

<!-- theologai-release-authority v1 role=developer-guide current=docs/CURRENT-RELEASE.md -->

This developer guide is not release-identity authority. For the sole active
production and preview-control snapshot, see
[`docs/CURRENT-RELEASE.md`](docs/CURRENT-RELEASE.md); release identities below
are dated historical evidence.

The local candidate provides twelve tools, seven prompts, eight Bible translations, six commentaries, 45 historical documents and works, Greek/Hebrew language tools, and on-chain donation support. Tools, resources, and prompts are available on every transport; MCP Logging is stdio-only because HTTP is stateless.

<!-- theologai-public-contract tools=12 structured=bible_cross_references,bible_lookup,bible_verse_morphology,classic_text_lookup,commentary_lookup,donation_config,historical_hierarchy_lookup,original_language_lookup,original_language_study,parallel_passages,primary_source_search,verify_donation -->

## Working Agreements

- Read the root `README.md` and the architecture sections relevant to the task. For release work, read `docs/CURRENT-RELEASE.md` and the [deployment procedure](docs/DEPLOYMENT.md); dated identities below do not establish current state.
- Tyler owns product behavior/design, spending, publishing, and production decisions. The current task owner handles technical implementation and verification within the authorized scope, including routine corrections.
- Infer the quality bar from the task; ask one focused question when an unresolved tradeoff would materially change the work.
- Trace persistent failures to their first incorrect step and revisit assumptions before adding more tuning, release machinery, or safeguards. Explain what each diagnostic or experiment establishes.
- Justify new infrastructure against an observed problem and reuse existing tools. Keep application-only releases, corpus preparation/activation, and broader workflow redesign separate unless the approved scope joins them.
- Match verification to changed behavior and release risk. Preserve required correctness, provenance, and release checks; identify the need before rebuilding the corpus or repeating expensive remote verification.
- Remote reads can consume shared quota. Honor approved cumulative read/write/spending limits, target identities, custody requirements, recovery rules, and separate preview/production gates. Do not blindly retry an operation with an unknown mutation outcome.
- Existing authorization carries through narrow corrections only within its terms; an explicit fixed revision, window, or operation limit remains binding. No publishing, deployment, binding/permission change, or credential access is implied by local implementation.
- Keep the current task summary in an existing brief or status record, link detailed receipts, and report the user-visible result, meaningful limitations, and required decisions in plain English.

## Generalizable research tools and skills

- Before substantial work, use the task brief or PR to describe the reusable capability, the boundary between code, data and research instructions, and how an unfamiliar source will exercise it. Prefer the smallest design demonstrated by representative cases.
- Compose structure, addressing, roles and citations independently. Keep source-specific parsing and exceptions in reviewed mappings or isolated importers. Another edition of a supported format should need no changes to shared indexing or runtime logic. Preserve explicit release inventories, provenance, rights checks and existing locators.
- Distinguish a work from its edition and source span, and a Scripture reference from a particular textual witness and token. Verify alignment before linking sources. Expose available evidence and gaps through tools. Teach query formulation, contextual reading, attribution and abstention in prompts and skills.
- Test shared behavior on contrasting examples, including synthetic works or unfamiliar passages. Where identity should be irrelevant, change identifiers, titles and creators while keeping structure fixed. Check equivalent navigation and retrieval after accounting for changed metadata, locators and legitimate ranking differences.
- Treat known failures as regression cases. Never tune production branches, boosts or synonyms to benchmark answers. Keep blind questions and rubrics outside implementation workspaces. Evaluate tool behavior separately from agent workflows, including discovery without supplied answers. Label self-review and independent grading separately.

## Release simplicity and security

TheologAI is a free hobby project maintained by one owner. Minimize operator work.
Get explicit owner approval before adding release gates, attestation systems,
proof frameworks, approval layers, workflows or release-specific exceptions.
When a release fails, first ask which requirement can be removed. Prefer standard
platform controls and a retained rollback pair. Keep product tests, provenance,
dependency audits and credential isolation intact.

Use the manual main workflow in [DEPLOYMENT.md](docs/DEPLOYMENT.md). Build once
without deployment credentials and promote the Preview-tested bundle. Keep the
prior Worker and D1 together. Rollback needs an owner decision.
[SEC-01–05](docs/security/SEC01-05-PRODUCTION-COMPLETE-2026-11-01.md) remain
resolved. SEC-06 is paused. Preserve existing account permissions, environment
protections and the domain-separated IP-only public rate-limit policy.

## Quick Start

```bash
npm run dev          # Start dev server (stdio, tsx watch)
npm run build        # TypeScript compile + copy data to dist/
npm run build:db     # Rebuild SQLite database from source data
npm test             # Run all tests (vitest)
npm run test:unit    # Unit tests only
npm start            # Production server (requires build first)
```

Set `PORT=3000` in `.env` for HTTP transport; omit for stdio.

## Architecture

```
src/
├── index.ts              # Entry point — stdio or HTTP transport (Node.js)
├── worker.ts             # Entry point — Cloudflare Workers (Streamable HTTP)
├── server.ts             # Node wrapper around the shared MCP registrar
├── worker-server.ts      # Worker wrapper around the shared MCP registrar
├── mcp/                  # Shared tools/resources/prompts, schemas, and errors
├── http/                 # Node and Worker transport policies
├── worker-env.ts         # Env type for Workers bindings (D1, secrets, vars)
├── tools/v2/             # Tool handlers + Node.js composition root
│   └── index.ts          # createCompositionRoot() — Node.js wiring (better-sqlite3)
├── tools/worker/         # Workers composition root
│   └── index.ts          # createWorkerCompositionRoot() — D1 wiring (per-request)
├── services/             # Business logic — async, works with both SQLite and D1
│   ├── bible/            # BibleService, CrossReferenceService, ParallelPassageService
│   ├── commentary/       # CommentaryService
│   ├── historical/       # HistoricalDocumentService
│   ├── languages/        # StrongsService, MorphologyService
│   └── donation/         # DonationService
├── adapters/             # External API clients + data repositories
│   ├── bible/            # EsvAdapter, NetBibleAdapter, HelloAoAdapter
│   ├── commentary/       # HelloAoCommentaryAdapter, metadata-only CcelSearchAdapter
│   ├── donation/         # OnChainVerifier
│   ├── data/             # SQLite repositories (Node.js — better-sqlite3)
│   ├── d1/               # D1 repositories (Workers — Cloudflare D1)
│   └── shared/           # Database.ts, HttpClient.ts, HtmlParser.ts
├── formatters/           # Pure Markdown formatting functions
├── kernel/               # Shared domain primitives
│   ├── reference.ts      # THE canonical Bible reference parser
│   ├── books.ts          # 66-book registry with all external format codes
│   ├── repositories.ts   # Async repository interfaces (shared by SQLite + D1)
│   ├── types.ts          # Shared TypeScript interfaces
│   ├── errors.ts         # Typed error hierarchy
│   └── cache.ts          # Generic LRU cache with TTL
└── data/                 # Compiled data (parallel-passages.json)

data/                     # Source data files
├── theologai.db          # SQLite database (built from source data)
├── biblical-languages/   # Strong's concordance, STEPBible morphology/lexicons
├── cross-references/     # OpenBible.info cross-reference TSV
├── historical-documents/ # 17 legacy creeds, confessions, catechisms (JSON)
└── historical-source-packs/ # 28 reviewed, sectioned-only source-pack editions

skills/                   # Agent skill workflows
├── word-study/           # Greek/Hebrew word study methodology
├── passage-exegesis/     # Systematic exegetical analysis
├── confession-study/     # Cross-tradition doctrinal comparison
├── primary-source-research/ # Topic discovery and Scripture reception
├── verify-historical-claim/ # Edition, context and attribution checks
└── compare-translations/ # Compare renderings and verse-local evidence

test/
├── unit/                 # Fast unit, contract, parity, and boundary tests
│   ├── kernel/           # reference, books, cache, errors (94 tests)
│   ├── formatters/       # bibleFormatter, commentary, historical, languages (75 tests)
│   ├── services/         # bible/, commentary/, historical/, languages/, async-compat/ (64 tests)
│   ├── adapters/d1/      # D1 repository tests (61 tests)
│   ├── tools/worker/     # Worker composition root (11 tests)
│   └── worker/           # Worker entry point and policy tests
├── integration/current/  # Shared Node/Worker MCP contract tests
├── worker-runtime/       # Real Workerd endpoint with isolated D1
├── helpers/              # Reusable test utilities (mockD1.ts)
├── fixtures/             # Shared test data
└── setup.ts              # Global test config
```

## MCP Capabilities

### Tools (12)

| Tool | Description |
|------|-------------|
| `bible_lookup` | Verse retrieval across 8 translations (ESV, NET, KJV, WEB, BSB, ASV, YLT, DBY) |
| `bible_cross_references` | OpenBible.info discovery leads with raw vote ranking, unspecified relationship semantics, bounded result windows, and pinned snapshot provenance |
| `parallel_passages` | Complete UBS source-attested groups by default; explicit legacy curated edges and separate OpenBible.info rows |
| `commentary_lookup` | 6 commentaries (Matthew Henry, JFB, Clarke, Gill, K-D, Tyndale) |
| `classic_text_lookup` | Browse 45 flat works, continue exact passages with offset and revision, or filter printed Scripture citations by work, creator and year range. 28 reviewed source-pack editions are sectioned-only; no remote CCEL body retrieval |
| `historical_hierarchy_lookup` | Browse Aquinas’s four authored Summa parts through Tertia Q90; exact nodes return direct text and the traditional Supplement is excluded. |
| `primary_source_search` | Search flat and hierarchical sources with a shared result limit and exact section or node locators |
| `original_language_lookup` | Strong's concordance plus opt-in exact corrected-corpus usage and bounded occurrence pages |
| `bible_verse_morphology` | Word-by-word grammatical analysis for all 66 books |
| `original_language_study` | Context-first study of one Greek or Hebrew token in one verse, with structured evidence and interpretive limits |
| `donation_config` | Structured voluntary-donation configuration: public web URL, recipient address, and ordered native/token assets; no feature unlocks or asset rankings |
| `verify_donation` | Structured, fail-closed receipt classification across Ethereum, Base, and Radius; no confirmation-depth or finality claim |

All tools have annotations: `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`.

Exact `original_language_lookup` corpus-usage budgets are fixed: `overview`
returns totals and complete books only; `study` returns the top 10 exact source
variants plus 8 occurrences by default (12 maximum); `technical` returns the
top 25 variants plus 20 occurrences by default (25 maximum). Omission preserves
the legacy response.

### Resources

| URI | Description |
|-----|-------------|
| `theologai://translations` | Available Bible translations |
| `theologai://commentaries` | Available commentators with coverage info |
| `theologai://primary-sources/catalog` | Read this unified metadata inventory before discovery. Check coverage and use the advertised hierarchy reader for nodes. |
| `theologai://documents/{slug}` | 45 historical works (17 legacy plus 28 reviewed source-pack editions; browseable) |
| `theologai://strongs/{number}` | Strong's dictionary entries (G####, H####) |

### Prompts (Guided Workflows)

These prompts provide structured research methodologies. **Auto-trigger**: when a user request matches one of these workflows, invoke the corresponding prompt before proceeding — do not wait for the user to type the slash command.

| Prompt | Slash Command | Trigger When User Asks To... |
|--------|---------------|------------------------------|
| `word-study` | `/mcp__theologai__word-study` | Study a Greek/Hebrew word, explore a Strong's number, or understand a biblical term's meaning |
| `passage-exegesis` | `/mcp__theologai__passage-exegesis` | Exegete a passage, do deep analysis of verses, or study a text systematically |
| `compare-translations` | `/mcp__theologai__compare-translations` | Compare how different translations render a passage, or explore translation differences |
| `confession-study` | `/mcp__theologai__confession-study` | Compare doctrines across creeds, confessions, and catechisms from different traditions |
| `primary-source-research` | `/mcp__theologai__primary-source-research` | Survey a topic or search one exact local work, then read selected exact sections as evidence |
| `verify-historical-claim` | Check a claim against exact local passages, authorial voice, qualifying evidence, and catalog coverage. |
| `donate` | `/mcp__theologai__donate` | Donate, support the project, contribute financially, or ask about donations |

When a user asks "what can you do?" or seems unsure how to proceed, mention these workflows as available research modes.

### Logging

Structured MCP logging via `server.sendLoggingMessage()` is advertised only on
stateful stdio. Stateless Node and Worker HTTP intentionally omit the Logging
capability.

## External APIs

- **HelloAO** (`bible.helloao.org`) — Free, no auth, 1000+ translations + 6 commentaries
- **ESV API** — Requires `ESV_API_KEY` env var, 100k/day limit
- **NET Bible API** — Free, no auth, includes 60k translator notes
- **CCEL discovery adapter** (`ccel.org`) — bounded future-provider architecture;
  preview exposes its disabled v7 discovery contract, production remains
  v6/local-only, and neither environment may execute a CCEL request without a
  separate release gate. The legacy body reader has been retired; see `NOTICE.md`.

## Conventions

- **ESM throughout** — `"type": "module"` in package.json; use `.js` extensions in imports
- **Dual deployment** — Node.js (stdio/HTTP via `src/index.ts`) and Cloudflare Workers (Streamable HTTP via `src/worker.ts`)
- **Composition roots** — Node.js wiring in `src/tools/v2/index.ts` (better-sqlite3); Workers wiring in `src/tools/worker/index.ts` (D1, per-request)
- **Error handling** — Typed errors from `src/kernel/errors.ts` (APIError, ValidationError, AdapterError, NotFoundError)
- **Caching** — Generic LRU cache in `src/kernel/cache.ts` with 1-hour TTL for API responses
- **Data storage** — SQLite via `better-sqlite3` (Node.js) or Cloudflare D1 (Workers); async repository interfaces in `src/kernel/repositories.ts`
- **Testing** — Vitest with 30s timeout; coverage targets: 80% lines, 75% functions, 70% branches
- **Formatting** — Tools return Markdown via pure functions in `src/formatters/`

## Data Pipeline

Source data files in `data/` are the source of truth. Build scripts compile into SQLite:

```bash
npm run build:db                # Build SQLite database from all sources
npm run build:strongs           # Strong's concordance → src/data/
npm run build:stepbible         # STEPBible morphology → src/data/
npm run build:stepbible:lexicons # STEPBible lexicons → src/data/
```

The SQLite database (`data/theologai.db`) is a derived artifact. Cross-references, Strong's, morphology, and historical documents are all queried via FTS5-indexed SQLite.
