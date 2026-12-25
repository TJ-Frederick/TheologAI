---
name: primary-source-research
description: Find and compare historical primary sources for a topic, including questions without a named work and studies of Scripture reception.
---

# Research from primary texts

Read `theologai://primary-sources/catalog` first. Establish which editions and parts are available, including hierarchical publications. For a missing requested witness, report the coverage gap and keep any alternatives clearly separate.

- Turn the question into a short expression a period writer might use. Try an opposing formulation or words from a promising passage. Search with `primary_source_search`, using the advertised local provider or standard depth. Leave work open for discovery. Use work diversity for surveys, relevance within an edition and separate query items for distinct creators. Keep within four queries and five exact sources for a first pass.
- Preserve work, creator and year constraints. Inspect scope, fallback notices and overflow. A relaxed match may omit an essential term. Use phrase mode to check specific wording. A bounded miss leaves the question open.
- For a relevant verse, also request `classic_text_lookup` with `scripture` and the applicable `work`, `author`, `startYear` or `endYear`. This finds printed references. Check how the passage uses the verse, including quotations by opponents. A verbal allusion can escape this index.
- Deduplicate by exact URI. Open each selected section or node with `resources/read`. For a node, use `historical_hierarchy_lookup` with locator.documentId as slug and locator.nodeKey to inspect the direct text and its position. For an exact passage use `classic_text_lookup` with work, ref and contextWindow 1. Continue with the same work and ref, returned revision and nextOffset as offset until the relevant argument is complete. If stale, restart. A sourceUri can open the enclosing source directly.
- Before quotation, distinguish headings and outlines from the body, objections from the respondeo and replies, and a canon's condemned proposition from its ruling. Cite edition, locator and the evidence actually read. Separate interpretation from quotation and disclose omitted leads or unavailable material.
