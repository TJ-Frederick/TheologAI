# Corpus capacity decision for Wave 2

**Proposal** — Keep one database for the next bounded expansion to roughly 50 flat
works. Prototype one copy per edition body in the coordinated schema change, subject
to the checks below. Matched rebuilds save 19.61 MiB. Even that leaves a warning
above 90% of the original ceiling. If the next commitment is 100 average works,
plan the two-domain split first. Defer a syntax binding until real aligned data,
access patterns and account capacity justify it.

## Reproduce locally

From f8e3297 with Node 22, npm ci and a closed, checkpointed, verified local build
(45 flat works plus Aquinas, schema 0011), allow about 5 GiB scratch and loopback.

```sh
node --import tsx scripts/benchmark-corpus-layouts.mjs data/theologai.db
```

The script checks manifest identity on a temporary copy. It uses offline Miniflare
and deletes its temporary directory on completion. Only use trusted builds because
it replays embedded DDL. Results below are local SQLite files before VACUUM.
No hosted resources were inspected. [D1 Free limits](https://developers.cloudflare.com/d1/platform/limits/)
list 500 MB per database, 5 GB per account and 10 databases. Budget 500,000,000
and 5,000,000,000 bytes conservatively. The table preserves the original 350 MiB
comparison. The [active release gate](RELEASE-CORPUS-CAPACITY.md) is 425 MiB.

| File | Bytes | MiB | Spare MiB to 350 MiB | to 500 MB | to 500 MiB (sensitivity) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Current build | 364122112 | 347.25 | 2.75 | 129.58 | 152.75 |
| Same schema replay control | 359272448 | 342.63 | 7.37 | 134.21 | 157.37 |
| Deduplicated single | 338706432 | 323.02 | 26.98 | 153.82 | 176.98 |
| Biblical and lexical | 257277952 | 245.36 | 104.64 | 231.48 | 254.64 |
| Historical with deduplication | 81461248 | 77.69 | 272.31 | 399.15 | 422.31 |
| Synthetic syntax | 28020736 | 26.72 | 323.28 | 450.11 | 473.28 |

The original has 307 free pages (1.20 MiB). Fresh replays have zero. The full
4.63 MiB control difference includes page packing and index rebuild effects.
The two-file total is 323.05 MiB. Three files total 349.77 MiB with the existing
synthetic MACULA generator (31,000 typical verse rows, inline JSON). This measures
a hypothetical load. Real source, token alignment, provenance and additional
indexes could change its size substantially.

Keep document_sections (22.08 MiB) and reconstruct all 2,988 repeated bodies
(18,183,328 UTF-8 bytes) via edition, section key and ordinal. A 0.50 MiB link
table replaces a 20.11 MiB table, excluding indexes. Never deduplicate across
unrelated witnesses by matching text. Keep both external-content FTS5 indexes.
Flat sections use Porter stemming and topics (9.66 MiB), while edition sections
index headings and content (9.39 MiB). Removing either changes search semantics.

## Growth model

Each cell is MiB for the growing file with small / mixed / large additions.
Two and three files share the same historical projection. Add 245.36 MiB for
the fixed biblical file and another 26.72 MiB for the optional syntax model.

| Flat works | Current | Deduplicated | Historical in either split |
| ---: | ---: | ---: | ---: |
| 50 | 347.9 / 354.7 / 366.3 | 323.5 / 328.3 / 336.5 | 78.1 / 83.0 / 91.2 |
| 100 | 354.0 / 429.4 / 557.0 | 327.8 / 381.0 / 471.2 | 82.5 / 135.7 / 225.9 |
| 250 | 372.5 / 653.3 / 1129.2 | 340.9 / 539.3 / 875.5 | 95.5 / 294.0 / 630.1 |
| 500 | 403.3 / 1026.6 / 2082.7 | 362.6 / 803.0 / 1549.2 | 117.3 / 557.7 / 1303.9 |

Add (works minus 45) × mean new text bytes × measured flat allocation per text
byte to each starting file. The smallest 15, all 45 and largest 15 average 36,243,
439,302 and 1,122,193 bytes. Across 19,768,600 source bytes, dbstat gives 3.564
bytes per byte today and 2.518 after deduplication. Include metadata and indexes,
prorate passage and citation pages by flat row share and hold Aquinas fixed.
These are scenarios. Many short sections, new hierarchies, dense citations and
different index designs can move the slope. Measure the actual selection before
approval. Even a split exceeds 500 MB at 500 average works.

## Local query checks

One statement per call, five warmups and 50 samples per case. Cells give p50/p95
in ms for prepared SQLite, then Workerd dispatch through local D1 including JSON.
Reads are maximum D1 rows_read. Every result matched the original on both paths.

| Probe | Current | Replay | Dedup | Two DB | Three DB | Reads |
| --- | --- | --- | --- | --- | --- | --- |
| Aquinas window | 0.060/0.077 · 1.00/1.37 | 0.056/0.077 · 0.87/1.29 | 0.069/0.088 · 1.04/1.41 | 0.073/0.113 · 1.00/1.68 | 0.049/0.068 · 0.75/1.19 | 8 |
| Rom 5:12 | 0.235/0.271 · 1.41/1.79 | 0.223/0.262 · 1.31/1.49 | 0.218/0.259 · 1.23/1.67 | 0.268/0.340 · 1.69/2.13 | 0.209/0.248 · 1.10/1.56 | 292 |
| Flat FTS | 0.351/0.383 · 1.16/1.44 | 0.350/0.389 · 1.07/1.33 | 0.343/0.365 · 0.96/1.42 | 0.384/0.486 · 1.42/1.72 | 0.337/0.365 · 0.90/1.17 | 2830 |
| Jn 3:16 words | 0.029/0.040 · 0.72/1.27 | 0.029/0.044 · 0.72/1.22 | 0.028/0.043 · 0.69/1.24 | 0.018/0.027 · 0.52/0.65 | 0.024/0.040 · 0.61/0.82 | 27 |
| Edition read | 0.011/0.020 · 0.68/1.01 | 0.013/0.031 · 0.72/1.05 | 0.026/0.038 · 0.67/1.02 | 0.017/0.028 · 0.50/0.67 | 0.025/0.039 · 0.60/0.98 | 1 → 2 |
| Edition FTS | 0.304/0.346 · 1.12/1.37 | 0.315/0.355 · 1.05/1.48 | 0.321/0.352 · 1.14/1.43 | 0.284/0.313 · 0.84/1.12 | 0.311/0.346 · 1.03/1.38 | 1778 |
| Syntax model | — | — | — | — | 0.007/0.011 · 0.47/0.61 | 1 |

The two FTS probes return five ranked hits for “grace”. The diagnostic edition
lookup by key costs one extra read with the join, starting at dedup. Serving code
does not issue this query. Passage windows and verse citations use existing adapter
SQL and their reads stayed flat. Timings vary, especially tail latency. These
warm trials establish neither hosted performance nor a latency guarantee.

## Replay and release tradeoffs

| Local replay | JSON MiB | Export s | Import s | Verify s |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 214.59 | 1.02 | 3.64 | 4.10 |
| Dedup | 197.10 | 1.02 | 3.79 | 4.04 |
| Biblical | 155.58 | 0.83 | 2.74 | 3.02 |
| Historical | 41.52 | 0.13 | 0.69 | 0.88 |
| Synthetic syntax | 25.62 | 0.03 | 0.07 | 0.08 |

Single run, JSON batches of up to 5,000 rows, one local transaction per file,
indexes rebuilt and ANALYZE run. Verification compares ordered row hashes including
rowids and reconstructed text, checks FTS against content, integrity, foreign keys,
page accounting and sealed link deletion. Actual D1 transfer and proof costs remain
unmeasured. Generated syntax data excludes acquisition and generation time.

- One database keeps current binding and rollback boundaries. The prototype view
  exposes rowid and cannot accept normal writes. Before adopting it, coordinate
  one schema decision with the architecture review. Verify importer order, same-edition
  ownership, immutable seals, source digests, FK constraints, locator continuity,
  FTS rebuild and Worker parity using the actual release pipeline.
- Two files keep flat and hierarchical discovery together. Both copies retain
  metadata and the seal because Strong’s and historical triggers depend on it.
  Split files require separate identity proofs before independent refreshes.
  Cross-domain research needs explicit orchestration and version checks.
- A third file adds a binding and verification for syntax. Joining token evidence
  across stores requires validated alignment. No cross-binding join was timed.
- For either split, verify every binding on preview, promote a coherent Worker and
  database set under separate approval, and retain the prior set for rollback.
  Serving, candidate and rollback generations together use 3 / 6 / 9 database slots
  for one / two / three files and about 1.02 / 1.02 / 1.10 GB at current sizes
  with deduplication. Actual free slots and bytes depend on other account usage.
