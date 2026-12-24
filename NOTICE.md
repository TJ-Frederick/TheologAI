# Data and content notices

TheologAI combines software with locally indexed and remotely retrieved research
sources. The project license does not replace the licenses or terms attached to
those sources.

## Commentary

- Matthew Henry, Jamieson-Fausset-Brown, Adam Clarke, John Gill, and
  Keil-Delitzsch commentary editions exposed through HelloAO are treated as
  public-domain source texts.
- Tyndale Open Study Notes are provided by Tyndale House, Cambridge under
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Adapted or
  redistributed Tyndale material must retain attribution and the applicable
  ShareAlike terms.

## Biblical-language and reference data

- OpenScriptures Strong's dictionaries: public domain.
- STEPBible TAGNT/TAHOT and related lexical data: CC BY 4.0; attribution to
  STEP Bible / Tyndale House, Cambridge.
- OpenBible.info cross references: CC BY.
- [UBS Parallel Passage Database](https://github.com/ubsicap/ubs-open-license/tree/fd7bcf88b20a1522d3916f437f012c561466fe7b/parallel%20passages),
  © 2023 United Bible Societies: CC BY-SA 4.0. TheologAI modifies the
  pinned `ParallelPassages.xml` source by parsing reference locators,
  normalizing them to its canonical book registry while retaining the original
  locators and source order, deriving deterministic group identities, and
  building lookup indexes. The resulting parallel groups remain attributed to
  the UBS Parallel Passage Database and carry the same ShareAlike license; the
  transformations do not add relationship types, direction, quotation status,
  confidence, or inferred parallels.
- UBS Hebrew Dictionary v0.9.2 / Semantic Dictionary of Biblical Hebrew,
  © United Bible Societies: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
  The inactive U3-T7 native-to-normalized coordinate bridge is a scoped derived
  data layer under that license. Its exact source pins, modification description,
  TAHOT/usfmtc witnesses, warranty disclaimer link, and strict coordinate-only
  limitation are in [the derived-material notice](docs/UBS-HEBREW-V0.9.2-DERIVED-NOTICE.md).
  No full UBS semantic corpus is included in a runtime bundle, database, or MCP
  response in this release.

## Local historical documents

The tracked historical-document JSON files identify the underlying work and
historical date, but most do not yet record the transcribed edition,
translation, source URL, or license. The age of an underlying creed,
confession, or catechism does not by itself establish the status of a modern
edition or translation. Treat this collection as research data pending a
document-by-document provenance audit; do not assume blanket public-domain or
redistribution rights. Completing that audit is a release-roadmap item.

### EEBO-TCP A17662 — Norton 1561 Institutes (inactive Gate 1 packet)

- The exact transcription is `A17662.xml` from Text Creation Partnership
  repository commit `32191150ad4a919dfd2c28c89b1dbc1c2396252a`, accompanied
  by that repository's unmodified per-work `README.md` at the same commit.
- The per-work README dedicates this EEBO-TCP Phase I keyboarded and encoded
  text under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).
  The [TCP licensing page](https://textcreationpartnership.org/about-the-tcp/about-partner-libraries/licensing-and-access/)
  provides broader program context.
- Attribution retained as project policy: Text Creation Partnership, EEBO-TCP
  Phase I, A17662. TheologAI converts TEI structure into deterministic
  plain-text sections, resolves line-end glyph markers without modernizing
  spelling, and preserves gaps and marginal notes as explicit markers.
- This rights determination covers the pinned transcription and XML encoding.
  It does **not** cover source page images or facsimiles. No images,
  facsimiles, or CCEL material are included in this packet.
- The packet is an offline acquisition and normalization foundation only. It
  is not registered in the public corpus, database, Worker, or MCP catalog.

## CCEL

The Christian Classics Ethereal Library hosts works with heterogeneous source
and edition rights. The current public MCP tools do not retrieve or republish
CCEL document bodies, and they do not advertise live CCEL discovery. Defensive
discovery adapters remain as inactive future-provider architecture. Any later
rollout requires a fresh provider-policy review and edition-specific rights
handling; CCEL hosting never implies a blanket public-domain or redistribution
license.

Provider URLs and more detailed citations are included in tool output where the
underlying source supplies them.

### Historical research editions

The local research pack includes Augustine’s *On Grace and Free Will* from NPNF First Series V (1887), Calvin’s Romans commentary in John Owen’s 1849 translation, and the historical English transcription of Luther’s *Concerning Christian Liberty* distributed as Gutenberg eBook 1911. The latter witness leaves the translator unidentified. Each entry records the acquired witness, digest, extent, exclusions, and US public-domain basis. [Edition manifest](data/historical-sources/research-editions.json) The added Formula of Concord uses Henry Eyster Jacobs’s 1911 English edition, pp. 491–671. Luther’s *On the Bondage of the Will* uses Edward Thomas Vaughan’s 1823 translation, pp. 3–470. Both are page-level scan transcriptions with editorial notes and OCR errors. [Jacobs scan](https://archive.org/details/bookofconcordors00gene) · [Vaughan scan](https://archive.org/details/martinlutheronbo00luth)

### Historical spine pack 3

The [edition records](data/historical-sources/historical-spine-pack-3.json) identify the transcriptions, US public-domain evidence, and exclusions. The [pack manifest](data/historical-source-packs/historical-spine-pack-3/manifest.json) pins the normalized packages and composition sources.

| Work | English edition and transcription | Sections |
|---|---|---:|
| Boethius, *The Consolation of Philosophy* | H. R. James, Elliot Stock, 1897. [Gutenberg 14328](https://www.gutenberg.org/ebooks/14328), Jonathan Ingram, Karina Aleksandrova and Distributed Proofreaders | 78 |
| Martin Luther, *The Large Catechism* | F. Bente and W. H. T. Dau, *Triglot Concordia*, 1921, pp. 565–773. [Gutenberg 1722](https://www.gutenberg.org/ebooks/1722), Project Wittenberg transcription by Allen Mulvey, prepared by Robert E. Smith | 26 |
| Jonathan Edwards, *A Divine and Supernatural Light* | H. Norman Gardiner, ed., *Selected Sermons*, Macmillan, 1904, II. [Gutenberg 34632](https://www.gutenberg.org/ebooks/34632), Distributed Proofreaders from Google Print scans | 6 |
| Jonathan Edwards, *Sinners in the Hands of an Angry God* | Same edition, sermon V | 3 |

The text follows these editions. Gardiner modernized spelling and punctuation. The Luther edition includes both prefaces and omits the separate admonition to confession. The Boethius text preserves verse lines and excludes the translator’s summaries and notes.

The Scripture citation index misses comma-separated references such as “Matt. 18, 20” in this Large Catechism transcription. The text remains searchable and available by exact section. A missing citation hit cannot establish that the work omits a verse.

In *A Divine and Supernatural Light*, the pinned Gutenberg 34632 transcription (line 1411) opens with “MATT. xvi.--” without a verse number. The edition preserves that reading. The Scripture index therefore has no Matthew 16:17 entry for this opening quotation. Search the sermon text or read its opening section (`edwards-divine-light`, `text`).

For offline regeneration, place the three original text files in a directory under their recorded filenames and run `node --import tsx scripts/import-historical-research-editions.mjs INPUT_DIRECTORY historical-spine-pack-3`. The importer checks the source digests before using the recorded line boundaries.
