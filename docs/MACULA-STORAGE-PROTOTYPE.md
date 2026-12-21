# MACULA sidecar feasibility after Phase 3B.3

**CONDITIONAL GO for a real-corpus experiment with one row per verse.**
The synthetic model fits the preferred budget even under stress. No modeled need
to drop either language. Real-data fit, source rights, alignment, independent
adjudication, import feasibility and hosted performance remain open.
This experiment is inactive and does not authorize acquisition or release.

## Reproduce locally

With locked dependencies and Node 22, run from the repository root

```sh
node --import tsx scripts/macula-sidecar/bench.ts
npx --no-install vitest run test/unit/scripts/maculaSidecar.test.ts
```

No pinned XML checkout or authoritative audit directory was available locally.
No corpus was fetched. All new measurements below use synthetic inputs.
The [contract](MACULA-SOURCE-CONTRACT.md) records a historical 207,106,048-byte
projection (197.51 MiB). It fits a standalone database by size alone.
Co-location is a separate decision. The [roadmap](ROADMAP.md) reports only
368 KiB of headroom in one pre-compaction audit against the 350 MiB project
gate. Neither that historical measurement nor this benchmark measures live capacity.

## Full model in better-sqlite3

One transaction per fresh in-memory database, page count times page size before
compaction. All keys are INTEGER PRIMARY KEY rowids, so the sizes include key
storage and no secondary indexes are needed. Writes estimate one insert per
row, excluding DDL, retries and future dictionaries. No remote import ran.

| Layout | Typical bytes (MiB) | Stress bytes (MiB) | Writes typical / stress |
|---|---:|---:|---:|
| Inline | 28,012,544 (26.715) | 36,548,608 (34.855) | 31,000 / 31,000 |
| Split | 29,237,248 (27.883) | 41,349,120 (39.434) | 62,000 / 62,000 |
| Indexed | 29,605,888 (28.234) | 43,163,648 (41.164) | 94,500 / 244,741 |

Inline keeps structure and outgoing edges in separate JSON columns on one row.
Split moves edges to a second row per verse. Indexed groups edges by source
token in a second table. These test three serving layouts without materializing
millions of normalized membership rows. Indexed reduces chain payload but its
stress seed costs at least three daily write allowances. Split doubles verse
reads without improving chain reads. Inline needs no graph join for verse output.

## Local Workerd D1 sample

4,000 verses (3,000 Hebrew and 1,000 Greek) in complete ten-verse blocks.
Each workload uses 60 deterministic starts balanced by language, including dense
verses. Each timed request follows an identical correctness probe. All outputs
matched the model, including shared roots, ordered edges and cross-verse chains.
Each cell gives **rows read p50/p95 · elapsed milliseconds p50/p95**.
Rows sum local D1 meta.rows_read across statements. Missing metadata prints null.
Elapsed time includes Miniflare dispatch, SQL, reconstruction and response parsing.

| Model / layout | Verse | Five verses | Chain |
|---|---:|---:|---:|
| Typical inline | 2/2 · 0.772/1.197 | 6/6 · 0.841/1.251 | 3/3 · 0.958/1.668 |
| Typical split | 4/4 · 0.844/1.078 | 12/12 · 0.896/1.655 | 3/3 · 0.906/1.256 |
| Typical indexed | 5/5 · 0.746/1.271 | 17/18 · 0.830/1.492 | 3/3 · 0.880/1.380 |
| Stress inline | 2/2 · 0.590/1.276 | 6/6 · 0.696/1.331 | 11/11 · 0.861/1.359 |
| Stress split | 4/4 · 0.733/1.463 | 12/12 · 0.766/1.647 | 11/11 · 0.894/1.179 |
| Stress indexed | 7/25 · 0.725/1.304 | 43/59 · 1.065/1.608 | 11/11 · 1.118/1.480 |

Verse/window takes one statement inline and two otherwise. Chains follow
outgoing links from the first token, up to three hops and 16 edges, with
visited-token suppression. All sampled chains used three statements.
Stress p95 JSON row payload for inline verse/window/chain was 2,976/7,570/1,968
bytes versus 3,536/8,801/449 indexed. Inline p95 Node reconstruction replay
averaged over 20 iterations per probe was 0.007/0.018/0.006 ms respectively.
Two runs matched on sizes, writes, reads, statement counts and payload statistics.
The table uses the first run. The script reports p50/p95/max. Local elapsed
and Node replay cannot establish hosted latency or the [Free Worker CPU
budget](https://developers.cloudflare.com/workers/platform/limits/) of 10 ms.
Production bundle delta **0 bytes** by unchanged inputs and local esbuild
inspection of src/worker.ts. Future adapter and decoder costs are unmeasured.

## Budget interpretation

[D1 Free limits](https://developers.cloudflare.com/d1/platform/limits/) include
500 MB per database, 5 GB total and 50 queries per invocation.
[Shared daily allowances](https://developers.cloudflare.com/d1/platform/pricing/)
are 5 million reads and 100,000 writes. Inline stress p95 reads extrapolate to

| Daily lookups | All verse | All five-verse | All chain |
|---:|---:|---:|---:|
| 1,000 | 2,000 | 6,000 | 11,000 |
| 10,000 | 20,000 | 60,000 | 110,000 |
| 50,000 | 100,000 | 300,000 | 550,000 |

These exclude existing traffic. Provisional preferred/acceptable ceilings are
50/100 MiB, 5/20 verse reads, 15/50 window reads and 50/150 chain reads.
Only indexed under stress exceeds acceptable p95 verse and window reads.

## Calibration and limits

- [Verifier](../scripts/macula-source-contract.ts) totals are 613,652 tokens,
  441,272 unique groups and 1,965,769 group references. The model represents
  the latter as inferred ancestor memberships, assuming one context per token.
  [Source lock](../data/biblical-languages/macula/SOURCE-CONTRACT.json) supplies
  475,911 Hebrew tokens (468,362 H and 7,549 A). Greek count is by subtraction.
- Assumptions include 23,000 Hebrew and 8,000 Greek verses, shared roots per
  pair, depth three or four and synthetic ordinal IDs encoding verse and position.
  Numeric slots stand for class, role, rule and Greek Rule or Hebrew head.
  Real ID mapping, lexical label dictionaries, irregular references, segmentation
  and deeper trees may add space. No word text or morphology is stored.
- Typical edges occur every twelfth token starting at position zero. Stress uses
  every third plus a second branch, a 65-token verse per block and a larger rule
  vocabulary. These distributions are assumptions. No incoming lookup was tested.
- Only same-corpus, resolved, allowlisted edges survive before sampling.
  Four synthetic Hebrew participantref and five subjref missing targets are
  excluded without guessing. The nine actual relationships remain unresolved.
