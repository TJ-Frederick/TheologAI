---
name: verify-historical-claim
description: Verify a historical quotation, attribution or doctrinal claim against an exact edition and its surrounding argument.
---

# Check a historical claim

Separate the proposed wording, speaker, edition and inference. Check `theologai://primary-sources/catalog` for the requested edition and its coverage. If absent, say the attribution is unresolved here. A parallel edition may be useful but cannot authenticate the original wording.

1. Start with the supplied citation. Use `classic_text_lookup` with work, ref and contextWindow 1. Open sourceUri or follow nextOffset as offset with the same work, ref and revision before quoting across a cut. If the revision changes, start again.
2. Without a locator, use `primary_source_search` for a distinctive phrase, then period vocabulary and a plausible counterclaim. Inspect fallback notices. Read the exact section or node URI. For hierarchical context use locator.documentId as slug and locator.nodeKey with `historical_hierarchy_lookup`.
3. Follow relatedRefs and check who is speaking. Pair objections with the respondeo and the corresponding reply. Test a canon's negation and conditions. Verify an outline against the numbered argument. For a biblical claim cross-check printed citations with `classic_text_lookup` using scripture and the same work or creator and date filters.
4. Give a supported, qualified, contradicted or unresolved verdict. Quote only verified wording with the exact edition and locator. Identify paraphrases, material exceptions and evidence against the claim. An unsuccessful search alone cannot refute attribution.
