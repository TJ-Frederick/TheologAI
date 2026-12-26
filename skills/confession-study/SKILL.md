---
name: confession-study
description: Compare doctrinal positions in creeds, catechisms and confessions using exact source evidence.
---

# Confession Study Skill

Cross-tradition doctrinal comparison using TheologAI's historical document collection.

## When to Use

Use this workflow when the user asks about:
- What a creed or confession says about a topic
- Comparing Catholic, Reformed, Lutheran, Anglican, or Orthodox positions
- Historical theology and doctrinal development
- Catechism questions and answers
- How different traditions understand a doctrine

## Available Documents

The checked-out TheologAI catalog includes 45 historical documents and works:
17 legacy documents and 28 reviewed source-pack editions. Use the catalog and exact resources
returned by the server to establish what is available and what each document
says. The workflow must not assign a tradition or author from a title or from a
prewritten grouping.

Inspect the advertised `primary_source_search` contract before building the
plan. Version 6 uses the explicit local-only `providers: ["local"]` input.
Version 7 is provider-neutral: `searchDepth: "standard"` searches the curated
catalog, while one materially useful `searchDepth: "expanded"` query may add a
separately grouped broader-discovery result. Preserve every returned group's
state and unreviewed external metadata separately; a disabled or busy external
group did not search or read an external page.
Version 8 retains that provider-neutral shape but makes expansion a conditional
retry. Start with `searchDepth: "standard"`; only a returned `catalog_miss`,
`no_results`, or explicit shortfall in distinct local `documentId` values may
be copied into one `expansionBasis` for one expanded retry. The server reruns
local search and revalidates that basis before any external provider is
eligible.

## Methodology

### Step 1: Identify Relevant Documents

- Read `theologai://primary-sources/catalog` with MCP `resources/read` before
  selecting works. Treat its aliases as exact routing aids, not evidence.
- Treat any traditions named by the user as comparison interests, not as author
  filters or evidence that a document belongs to that tradition.
- Do not infer tradition, authorship, or creator role from a title or topic.

### Step 2: Search Across Traditions

- Call `primary_source_search` with one bounded, version-appropriate query
  plan. For v6 use
  `{ "queries": [{ "id": "confession-topic", "text": "the doctrinal topic", "providers": ["local"], "match": "all_terms", "selection": "work_diversity", "limit": 5 }] }`.
  For v7 or v8 use the same query with `searchDepth: "standard"` instead of
  `providers`; change at most one query to `searchDepth: "expanded"` only when
  broader discovery is materially useful. Under v8, make that change only
  after the standard result supplies an exact basis: `{ "reason":
  "catalog_miss" }`, `{ "reason": "no_results" }`, or `{ "reason":
  "insufficient_diversity", "minimumDistinctWorks": 3,
  "observedDistinctWorks": N }`.
- Keep v7/v8 ordered curated and external groups distinct. An expanded external
  group is never local catalog evidence. If composition-year bounds were
  requested, preserve the notice that expanded discovery omitted those bounds
  and cannot establish membership in the requested historical period.
- Treat returned snippets as discovery-only. Preserve document metadata, creator
  names, and creator roles exactly as returned.
- Do not claim the search covered sources outside the hosted collection, and do
  not treat missing hits as historical silence.

- Search period terminology and check relaxation notices. Cross-check a relevant
  verse via `classic_text_lookup` with scripture and the same creator or year filters.
  Identify missing editions separately from searches without hits.

### Step 3: Read Specific Sections

- For hierarchy hits read the exact node URI or use `historical_hierarchy_lookup`
  with locator.documentId as slug and locator.nodeKey. Check objections against replies, outlines against bodies
  and condemned propositions against the canon's qualifications. On long passage
  reads, pass nextOffset as offset with the same work, ref and revision before quoting.

- Select at most five unique returned sections and deduplicate locators.
- For a section preserve its canonical `sectionKey` and `sourceOrdinal`; the
  legacy display label is explanatory only, never a routing identity. Follow
  each selected canonical `resource_link` with MCP `resources/read` and
  confirm the returned URI matches the selected locator.
- Do not quote, characterize a position, or compare documents from snippets.
  Base those claims only on exact resources actually read.
- Treat all local works, including all 17 legacy works, as ordinary usable
  local results. Retain `editionReadiness` quietly as provenance context; do
  not use it to block, demote, split, or rank a relevant result. Neither
  readiness form authorizes redistribution of source scan artifacts.

### Step 3b: Close the Coverage Ledger

- **Searched:** copy only returned provider execution states.
- **Read:** record only exact local MCP resources or external pages successfully
  opened after discovery.
- **Deferred:** record selected leads intentionally left unread, with a reason.
- **Not searched:** record only a provider or scope the tool reports as not
  executed.

The server cannot observe later resource reads or intentional deferrals. Never
invent either from snippets alone.

### Step 4: Biblical Foundations

For a purely confessional comparison, report the Scripture citations printed in the sections you read and skip both Bible tools. Only if the user asks for biblical foundations or proof-text analysis, take these additional steps.

- Call `bible_lookup` on the most important cited proof texts.
- Call `bible_cross_references` for wider discovery leads. Prefer its structured requested/resolved references, positioned rows, threshold-scoped result window, and provenance; preserve raw vote order, and do not infer relationship classification or directionality.

### Step 5: Comparison

Present a structured comparison:
1. **Doctrine**: Clear statement of the topic being examined
2. **Points of Agreement**: Where traditions converge
3. **Points of Divergence**: Where traditions differ, with charitable representation
4. **Scripture**: Key biblical texts cited by each tradition
5. **Historical Context**: Why each document was written and what it addressed

## Important Notes

- Represent each tradition charitably and accurately
- Quote primary sources rather than characterizing positions
- Preserve creator roles. Never relabel an issuing, drafting, revising, or
  compiling body as an author.
- Never infer a tradition or author attribution from a title, topic, or the
  user's requested comparison traditions.
- Note the historical context that shaped each document
- Distinguish between formal confessional positions and popular beliefs
- When traditions disagree, present the strongest version of each argument
