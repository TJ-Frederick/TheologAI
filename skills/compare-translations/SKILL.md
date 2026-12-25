---
name: compare-translations
description: Compare Bible translations of a passage and investigate consequential differences in wording using verse-local language evidence.
---

# Compare renderings

Check `theologai://translations` for the requested witnesses. Call `bible_lookup` for each translation with the same reference. Keep each returned translation label and provenance alongside its wording. Report failures and partial coverage. Align verse boundaries before comparing omissions or additions.

Group genuinely different readings by clause. Distinguish word order, supplied words and changes in meaning. For a consequential difference, inspect one exact verse with `bible_verse_morphology`. Resolve ambiguous occurrences by source position and use `original_language_study` on that token. Explain which readings the immediate syntax and context support. A gloss list alone cannot choose a rendering.

Separate translation choices from claims about manuscript differences. Leave textual causes unresolved without witness evidence. If historical reception matters, use the catalog and filtered Scripture citations to check which wording a commentator actually quotes before connecting it to a modern version.
