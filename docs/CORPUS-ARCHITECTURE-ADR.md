# Corpus architecture decision for Wave 2

Proposed for review against the local schema 0011 candidate (45 flat entries plus Aquinas).
Keep the two existing readers. Let importers describe the evidence available for each
edition. Use those facts independently in shared indexing, discovery and exact lookup.
The acceptance test is another edition of a supported format with no shared code edits.
A new source still needs rights review, provenance, validation and explicit release approval.

## Identity and evidence

- Distinguish a work from its edition and version. Preserve both public Calvin slugs.
  Group Beveridge and Norton only by reviewed correspondence. Their chapter and
  transcription keys are not interchangeable. Reject ambiguous edition selection.
  For the 17 legacy documents, use the pinned source hash in place of a reviewed
  edition identity. Keep work and edition claims null where the build does today.
- Resolve each public work and ref within the pinned edition to an ordered section or
  direct node body, then to its one-based Unicode code-point start and length. Preserve
  existing section, node and passage URIs, aliases and ordinal order. Keep source order
  separate from canonical numbering and from the row IDs used by foreign keys.
- A printed Scripture citation has its own spelling, location and normalized verse range.
  Keep it distinct from a textual witness and token ID. Joining STEPBible and MACULA
  would require verified alignment, including explicit gaps and one-to-many matches.

| Existing evidence | Shared behavior | Edition responsibility |
| --- | --- | --- |
| Wesley sermons, Calvin outlines, Aquinas nodes | Traverse ordered units, optionally with parents. Only direct text supports a quotation. | Supply stable keys, parent links where present, coverage and omissions. |
| Westminster paragraphs, Trent canons, Luther and Formula printed pages | Resolve validated refs to spans independently of navigation. | Map number restarts, printed markers and exceptions. |
| Calvin outline/body, Trent canon, Aquinas objection/reply | Expose an attested role and verified links when available. | Validate boundaries and pairing. Preserve a whole section when finer roles are uncertain. |
| Edwards sermons, Boethius sections, Wesley sermons | Read bounded spans regardless of unit size. Index only printed verse matches. | Supply title, creator, dates, edition and evidence for each claim. Missing metadata stays unknown. |

Reuse existing passage rows and catalog metadata. One hierarchy and two page-marked
editions do not justify a generic parser framework. Keep their parsers isolated and
share the validated results. A role is evidence about form, never an endorsement.

## Hardcode audit and disposition

Scope covers the 46 public IDs in TypeScript and MJS plus indirect pack, alias and
corpus selectors in the historical build and serving paths. Grouped by behavior.

| Location | Current dependency | Wave 2 disposition |
| --- | --- | --- |
| scripts/index-historical-passages.ts, scripts/build-database.ts | Trent's 11 canon blocks and Roman sequence checks, Westminster's extra ninth section, Beveridge's repeated outline, split chapters and III.22 gap | Move transcription rules to isolated edition mappings or importers. Keep validation and whole-section fallbacks. |
| Same indexer | Formula and Bondage slug pair selects printed pages | Parse the declared format once at import. Reject missing, reordered or inconsistent page markers. |
| Same indexer, HistoricalDocumentService.ts | Aquinas slug supplies dates and four part codes. Article parsing counts objections and replies. Runtime constructs related refs by suffix. | Take dates from the publication. Keep article syntax with the importer. Return only verified companions in the same group. |
| Same indexer, adapters/shared/historicalPassages.ts | Ephes, Philip and Jo aliases, Roman chapters, title hits at position zero, first 50 matches in composition order | Review ambiguous spellings as citation data. Preserve bounded ordering and overflow disclosure. Distinguish title from body before claiming an exact hit position. |
| adapters/shared/historicalPassages.ts | Numeric Westminster and Trent refs select whole sections with adjacent source sections | Preserve compatibility via explicit locator metadata. Avoid interpreting every numeric key as a legacy alias. |
| tools/v2/classicTexts.ts, mcp/prompts.ts | ST and Summa aliases bypass the flat catalog. Examples name editions and prompts teach separate discovery. | Use reviewed aliases and available operations. Keep examples illustrative and preserve exact calls. |
| LocalPrimarySourceSearchProvider.ts | Flat documents only. Five zero-hit, non-phrase rewrites cover atonement, theosis, simplicity, substitution and sola fide. | Measure with and without expansion. Remove unsupported rewrites after review. Never add benchmark-specific boosts. |
| scripts/historical-source-packs.ts, scripts/build-database.ts | Norton external package path exception, core-eight audit, exact release membership, Pack 3 sorted last for materialization and passage IDs | Keep the narrow path allowlist and release gates. Encode append order as reviewed build data before adding packs. Preserve prior IDs. |
| scripts/passage-corpus-expectations.ts | Two transform-14 identities on 0011 with different inventories, counts digests, source rows and grace sentinels (872 vs 889) | Retain strict identity matching and rejection of crossed inventories. Schema alone never selects a corpus. |

The remaining identity hits stay outside shared retrieval.

- Keep Aquinas part lists and coverage in the two sectionedEditionCollection foundations,
  historical-hierarchy and publication checks, active-aquinas and Gutenberg scripts.
  Preserve 3,185 nodes, 3,184 direct bodies, the Tertia Q90 boundary and Supplement exclusion.
- Keep Norton normalization, historical-sectioned-delivery and transform-12 checks isolated.
  Keep Augustine preparation, historical research edition imports (including Edwards)
  and spine replay source-specific. Preserve exact rights, checksums and omissions.
- Retain literal probes in verify-data-manifest, verify-database, audit-corpus-release,
  D1 readiness/parity, hosted profile, release acceptance and promotion. Keep Unicode
  manifest finalization tied to passage-corpus-expectations for transform 14. Capacity examples
  and evaluate-historical-research fixtures measure behavior and must never route production.

## Unified discovery without a new reader

mcp/server.ts already lists hierarchy resources separately, but mcp/primarySourceCatalog.ts
receives flat documents only. Include active publications in the metadata-only catalog.
Advertise supported search and reading operations plus coverage. For an unscoped
primary_source_search, apply the same requested filters to eligible entries in both
indexes. Query sections_fts and existing hierarchy body FTS under a shared limit.
Preserve ordering within each list and interleave deterministically for the first trial.
Raw BM25 scores from separate indexes have different scales. Report partial coverage,
unsupported filters and extra hits rather than silently widening scope.

Keep local section results intact and add a distinct direct-node locator with its
canonical URI. Follow it via historical_hierarchy_lookup for directory or exact reading.
Tools expose source text, provenance, role and limits. Skills and prompts teach query
reformulation, reading objections with answers, checking attribution and abstaining.
Test discovery without a supplied work or tool hint separately from exact navigation.

## Long passages and storage checkpoint

On the local candidate, 267 of 30,960 historical_passages rows have characters > 8192.
Of these, 260 have role source_section. All 55 Wesley sermons, six Boethius units,
four Edwards units and 24 Aquinas passages exceed the cap. The longest is Trent
at 312,679 characters. The existing tool flags excerpts and links the source, but a
passage lookup cannot continue inside that span.

Add an optional zero-based offset to exact reads. Default to today's first excerpt.
Read at most 8,192 code points from the selected span using the stored start plus
offset, bounded by its remaining length. Always return total and returned range.
Supply the next offset only when more remains. Bind it to the same source, ref and revision.
Reject stale or invalid requests. Keep neighbor windows on the first page only.
Check concatenation against the source, including supplementary Unicode at the cut,
exact multiples, final short pages, legacy numeric refs and hierarchy bodies.

Offsets, catalog composition and dual-index queries can use today's database.
The disposable replay saves 19.61 MiB with single-copy bodies. For modest growth,
prioritize that layout and verify edition ownership, row IDs,
foreign keys, FTS rebuilds and identical excerpts on both runtimes before adopting it.
A domain split should keep both historical indexes with their bodies and provenance.
Decide together whether deduplication and persistent citation-origin or locator data
require one coordinated migration. Defer schema changes until those needs are measured.

## Regression evidence

historicalSourcePacks.test.ts loads two fictional identities through checksummed packs,
materializes and indexes them, then checks equivalent author-scoped discovery, ordered
context, exact URIs and explicit citations. Joining the sections moves the citation
and removes the neighbor. Scholastic phrasing alone yields no role or companion links,
and a chapter alone yields no verse. This covers the flat path. Wave 2 still needs
substitution on hierarchical discovery and continuation parity on SQLite and D1.
