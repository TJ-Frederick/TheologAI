import type { Server } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import { parseReference } from '../kernel/reference.js';
import { parseStrongsIdentity } from '../kernel/strongs.js';
import { PUBLIC_DONATION_URL } from '../kernel/publicUrls.js';
import { validatePromptArguments } from './validation.js';
import { createPrimarySourceSearchDescriptor, type PrimarySourceSearchDescriptor } from './primarySourceSearchDescriptor.js';

export interface RecommendedToolCall {
  tool: string;
  arguments: Record<string, unknown>;
}

const TRANSLATIONS = new Set(['ESV', 'NET', 'KJV', 'WEB', 'BSB', 'ASV', 'YLT', 'DBY']);
const PROMPT_DEPTHS = ['beginner', 'intermediate', 'technical'] as const;
export type PromptDepth = typeof PROMPT_DEPTHS[number];
const DEPTH_ARGUMENT_DESCRIPTION = 'Workflow depth: beginner, intermediate, or technical. An explicit depth wins. When mapping natural-language wording, use beginner for simple/beginner requests, technical for raw-evidence/technical requests, and intermediate otherwise. Default: intermediate.';
const CCEL_DATE_CAPABILITY_NOTICE = 'Expanded discovery does not provide reviewed composition-date filtering; any returned broader hit is not composition-date evidence.';
const CCEL_DATED_FALLBACK_NOTICE = 'Expanded discovery deliberately omits the requested catalog composition-year bounds; any returned broader hit cannot establish membership in that requested range.';

const classifiedPromptParams = z.object({
  name: z.unknown(),
  arguments: z.unknown().optional(),
}).passthrough();

function translation(value: string | undefined): string {
  const normalized = value?.trim().toUpperCase();
  return normalized && TRANSLATIONS.has(normalized) ? normalized : 'ESV';
}

function isSingleVerseReference(value: string): boolean {
  try {
    const reference = parseReference(value);
    return reference.startVerse != null && reference.endVerse == null;
  } catch {
    return false;
  }
}

function containingChapterReference(value: string): string {
  try {
    const reference = parseReference(value);
    return `${reference.book.name} ${reference.chapter}`;
  } catch {
    return value;
  }
}

export function resolvePromptDepth(args: Record<string, string> | undefined): PromptDepth {
  const requested = args?.depth;
  return requested && (PROMPT_DEPTHS as readonly string[]).includes(requested)
    ? requested as PromptDepth
    : 'intermediate';
}

function depthWorkflowGuidance(depth: PromptDepth): string {
  if (depth === 'beginner') {
    return 'After reading the evidence and English context, explain one likely nuance in plain English. Label it explicitly as prompt-produced interpretation supported by the cited evidence, state reasonable alternatives when ambiguity remains, and say what the evidence cannot prove. The deterministic tool does not select contextual meaning.';
  }
  if (depth === 'technical') {
    return 'Keep raw source identity, morphology, provenance, semantic candidates, ambiguity, and bounded corpus occurrences visible and source-separated. Do not turn frequency or a source candidate into a contextual verdict. The deterministic tool does not select contextual meaning.';
  }
  return 'Explain the lemma, source form, transliteration, morphology, source-attributed lexical range, and local context. Keep that lexical range separate from English translation comparison, and label contextual conclusions as interpretation rather than deterministic tool output.';
}

function lexicalOverviewDepthGuidance(depth: PromptDepth): string {
  if (depth === 'beginner') {
    return 'Present compact candidate identities and source-attributed lexical cues in plain English. Without one verse, do not produce a likely contextual nuance or choose a meaning.';
  }
  if (depth === 'technical') {
    return 'Keep raw source identities, provenance, lexical cues, exact surface variants, and bounded occurrence evidence visible and source-separated. Frequency does not establish contextual meaning.';
  }
  return 'Explain candidate lemmas, source forms, transliterations, and source-attributed lexical range while clearly withholding any verse-specific conclusion.';
}

/**
 * Machine-checkable calls used by prompt prose. Keeping these structured lets
 * tests prove that guided workflows remain executable as tool schemas evolve.
 */
export function recommendedToolCallsForPrompt(
  name: string,
  args: Record<string, string> | undefined,
  descriptor: PrimarySourceSearchDescriptor = createPrimarySourceSearchDescriptor(),
): RecommendedToolCall[] {
  switch (name) {
    case 'word-study': {
      const word = args?.word?.trim() ?? '';
      const reference = args?.reference?.trim();
      const depth = resolvePromptDepth(args);
      const strongsIdentity = parseStrongsIdentity(word);
      const lexical = strongsIdentity
        ? [{
          tool: 'original_language_lookup',
          arguments: {
            strongs_number: strongsIdentity.publicId,
            include_extended: true,
            detail_level: 'detailed',
            usage_level: depth === 'technical' && !reference ? 'technical' : 'overview',
          },
        }]
        : [{ tool: 'original_language_lookup', arguments: { query: word, limit: 10 } }];
      return reference
        ? [
          { tool: 'bible_lookup', arguments: { reference, translation: 'ESV', includeFootnotes: true } },
          { tool: 'bible_lookup', arguments: { reference, translation: 'KJV' } },
          ...(isSingleVerseReference(reference)
            ? [{ tool: 'bible_verse_morphology', arguments: { reference, expand_morphology: true } }]
            : []),
          ...lexical,
        ]
        : lexical;
    }
    case 'passage-exegesis': {
      const reference = args?.reference ?? '';
      const singleVerse = isSingleVerseReference(reference);
      const commentaryReference = containingChapterReference(reference);
      return [
        { tool: 'bible_lookup', arguments: { reference, translation: translation(args?.translation), includeFootnotes: true } },
        { tool: 'bible_lookup', arguments: { reference, translation: 'KJV' } },
        ...(singleVerse ? [{ tool: 'bible_verse_morphology', arguments: { reference, expand_morphology: true } }] : []),
        ...(singleVerse ? [{ tool: 'bible_cross_references', arguments: { reference } }] : []),
        { tool: 'parallel_passages', arguments: {
          reference,
          corpora: ['ubs_source_attested'],
          maxGroups: 5,
          includeText: false,
        } },
        { tool: 'commentary_lookup', arguments: { reference: commentaryReference, commentator: 'Matthew Henry' } },
        { tool: 'commentary_lookup', arguments: { reference: commentaryReference, commentator: 'John Gill' } },
        { tool: 'classic_text_lookup', arguments: { query: `themes in ${reference}` } },
      ];
    }
    case 'compare-translations': {
      const reference = args?.reference ?? '';
      const singleVerse = isSingleVerseReference(reference);
      const requested = (args?.translations || 'ESV,KJV,NET,BSB')
        .split(',')
        .map(item => item.trim().toUpperCase())
        .filter(item => TRANSLATIONS.has(item));
      const translations = [...new Set(requested)].slice(0, 8);
      const selected = translations.length > 0 ? translations : ['ESV', 'KJV', 'NET', 'BSB'];
      return [
        ...selected.map(item => ({ tool: 'bible_lookup', arguments: { reference, translation: item } })),
        ...(singleVerse ? [{ tool: 'bible_verse_morphology', arguments: { reference, expand_morphology: true } }] : []),
      ];
    }
    case 'confession-study': {
      const topic = args?.topic ?? '';
      return [{
        tool: 'primary_source_search',
        arguments: {
          queries: [{
            id: 'confession-topic',
            text: topic,
            ...(descriptor.contractVersion === '8'
              ? { searchDepth: 'standard' }
              : descriptor.contractVersion === '7'
                ? { searchDepth: 'expanded', expandedLimit: 3 }
                : { providers: ['local'] }),
            match: 'all_terms',
            selection: 'work_diversity',
            limit: 5,
          }],
        },
      }];
    }
    case 'primary-source-research': {
      const topic = args?.topic?.trim() ?? '';
      const work = args?.work?.trim();
      const requestedLimit = Number(args?.maxSections?.trim() || '3');
      const limit = Number.isSafeInteger(requestedLimit) && requestedLimit >= 1 && requestedLimit <= 5
        ? requestedLimit
        : 3;
      const authors = (args?.authors ?? '').split(',').map(value => value.trim()).filter(Boolean).slice(0, 4);
      const startYear = args?.startYear === undefined ? undefined : Number(args.startYear.trim());
      const endYear = args?.endYear === undefined ? undefined : Number(args.endYear.trim());
      const scoped = {
        ...(work ? { work } : {}),
        ...(startYear !== undefined ? { startYear } : {}),
        ...(endYear !== undefined ? { endYear } : {}),
      };
      const localCall: RecommendedToolCall = {
        tool: 'primary_source_search',
        arguments: {
          queries: (authors.length ? authors : [undefined]).map((author, index) => ({
            id: author ? `creator-${index + 1}` : work ? 'exact-local-work' : 'topic-survey',
            text: topic,
            ...(descriptor.contractVersion !== '6' ? { searchDepth: 'standard' } : { providers: ['local'] }),
            match: 'all_terms',
            selection: work ? 'relevance' : 'work_diversity',
            ...scoped,
            ...(author ? { author } : {}),
            ...(descriptor.contractVersion === '7' && index === 0 ? { searchDepth: 'expanded', expandedLimit: 3 } : {}),
            limit,
          })),
        },
      };
      if (descriptor.contractVersion !== '7') return [localCall];
      // A prompt materialization may authorize only one expanded-discovery
      // attempt. Additional creator scopes remain standard catalog searches.
      return [localCall];
    }
    case 'donate':
      return [{ tool: 'donation_config', arguments: {} }];
    default:
      return [];
  }
}

function callText(call: RecommendedToolCall): string {
  return `\`${call.tool}\` with \`${JSON.stringify(call.arguments)}\``;
}

export function registerPromptHandlers(
  server: Server,
  descriptor: PrimarySourceSearchDescriptor = createPrimarySourceSearchDescriptor(),
): void {
  server.setRequestHandler('prompts/list', async () => ({
    prompts: [
      {
        name: 'word-study',
        description: "Guided Greek/Hebrew word study using Strong's concordance, morphology, and lexicon data",
        arguments: [
          { name: 'word', description: 'The English word, Greek/Hebrew term, or Strong\'s number (e.g. "love", "agape", "G26")', required: true },
          { name: 'testament', description: 'Focus on OT (Hebrew) or NT (Greek). Default: auto-detect.', required: false },
          { name: 'reference', description: 'One verse providing context for the word. Without it, the workflow is a lexical overview, not a claim about meaning in a verse.', required: false },
          { name: 'depth', description: DEPTH_ARGUMENT_DESCRIPTION, required: false },
        ],
      },
      {
        name: 'passage-exegesis',
        description: 'Systematic exegesis of a Bible passage: text, cross-references, commentary, and original language analysis',
        arguments: [
          { name: 'reference', description: 'Bible reference (e.g. "John 3:16", "Romans 8:28-30")', required: true },
          { name: 'translation', description: 'Primary translation. Default: ESV.', required: false },
          { name: 'depth', description: DEPTH_ARGUMENT_DESCRIPTION, required: false },
        ],
      },
      {
        name: 'compare-translations',
        description: 'Compare a passage across multiple Bible translations to highlight differences in rendering',
        arguments: [
          { name: 'reference', description: 'Bible reference (e.g. "Philippians 2:6-8")', required: true },
          { name: 'translations', description: 'Comma-separated list of translations. Default: ESV,KJV,NET,BSB.', required: false },
          { name: 'depth', description: DEPTH_ARGUMENT_DESCRIPTION, required: false },
        ],
      },
      {
        name: 'confession-study',
        description: 'Cross-tradition doctrinal comparison across creeds, confessions, and catechisms',
        arguments: [
          { name: 'topic', description: 'The doctrine or topic to compare', required: true },
          { name: 'traditions', description: 'Comma-separated traditions to focus on', required: false },
        ],
      },
      {
        name: 'primary-source-research',
        description: descriptor.contractVersion !== '6'
          ? 'Find curated primary-source evidence and optionally broaden discovery without treating snippets as evidence'
          : 'Find and read bounded evidence from the locally indexed historical collection',
        arguments: [
          {
            name: 'topic',
            description: descriptor.contractVersion !== '6'
              ? 'Topic or terms for standard catalog research and optional expanded discovery.'
              : 'Topic or terms to find in the local historical collection',
            required: true,
          },
          {
            name: 'work',
            description: descriptor.contractVersion !== '6'
              ? 'Optional exact catalog work title/slug. Expanded discovery reuses the literal text as an unreviewed search restriction, not shared reviewed metadata or an author name.'
              : 'Optional exact local work title or slug; not an author name',
            required: false,
          },
          {
            name: 'authors',
            description: descriptor.contractVersion !== '6'
              ? descriptor.contractVersion === '8'
                ? 'Optional comma-separated creators. Each becomes a separate exact catalog creator query. The guided workflow may conditionally retry at most one proven local gap with expanded discovery.'
                : 'Optional comma-separated creators. Each becomes a separate exact catalog creator query; only the first scope is broadened immediately, while later scopes remain standard searches. Creator roles remain explicit.'
              : 'Optional comma-separated canonical creator names. Each creator becomes a separate query; creator roles remain explicit.',
            required: false,
          },
          {
            name: 'startYear',
            description: descriptor.contractVersion !== '6'
              ? 'Optional inclusive catalog composition-year lower bound as an integer string. Expanded discovery deliberately omits this bound and warns that broader results are not date-filtered.'
              : 'Optional inclusive composition-year lower bound as an integer string.',
            required: false,
          },
          {
            name: 'endYear',
            description: descriptor.contractVersion !== '6'
              ? 'Optional inclusive catalog composition-year upper bound as an integer string. Expanded discovery deliberately omits this bound and warns that broader results are not date-filtered.'
              : 'Optional inclusive composition-year upper bound as an integer string.',
            required: false,
          },
          { name: 'maxSections', description: 'Maximum selected sections as a string integer from 1 to 5. Default: 3.', required: false },
        ],
      },
      {
        name: 'verify-historical-claim',
        description: 'Check a historical attribution against exact passages, related arguments and stated catalog coverage.',
        arguments: [{ name: 'claim', description: 'Claim and any proposed citation to verify.', required: true },
          { name: 'work', description: 'Optional edition or catalog work slug.', required: false }],
      },
      { name: 'donate', description: 'Guide for donating to support TheologAI development', arguments: [] },
    ],
  }));

  server.setRequestHandler('prompts/get', { params: classifiedPromptParams }, async (params) => {
    const { name, arguments: args } = params;
    validatePromptArguments(name, args);
    // validatePromptArguments narrows both values after the permissive wire boundary.
    if (typeof name !== 'string') throw new Error('Unreachable prompt-name validation state');
    const calls = recommendedToolCallsForPrompt(name, args, descriptor);

    let text: string;
    switch (name) {
      case 'word-study': {
        const word = args?.word ?? '';
        const reference = args?.reference?.trim();
        const depth = resolvePromptDepth(args);
        const depthGuidance = depthWorkflowGuidance(depth);
        const lexicalUsageLevel = depth === 'technical' && !reference ? 'technical' : 'overview';
        const exactStrongs = parseStrongsIdentity(word) !== undefined;
        const testament = args?.testament;
        const testamentHint = testament
          ? ` Focus on the ${testament.toUpperCase() === 'OT' ? 'Hebrew (Old Testament)' : 'Greek (New Testament)'}.`
          : '';
        text = reference
          ? `Conduct a context-first word study on "${word}" in ${reference} at **${depth}** depth.${testamentHint}

1. **Read the context** — ${callText(calls[0])}; compare ${callText(calls[1])}.
2. **Resolve the verse token** — ${callText(calls[2])}. Prefer structured \`words[]\`: preserve the selected word's raw \`morphologyCode\`, nullable \`text\`, \`lemma\`, and \`morphologyExpansion\`, plus \`provenanceIds\` and \`lemmaProvenanceIds\`; use Markdown only as fallback. An empty \`lemmaProvenanceIds\` means no lemma is present to attribute. Identify the source form, lemma, Strong's identifier, or exact local gloss corresponding to the user's term. Then call \`original_language_study\` with ${reference}, that verse-local target, and \`depth: "${depth}"\`. If \`study.status\` is \`needs_disambiguation\`, select a candidate only from sentence context and call it again with that source position; do not guess. Treat returned semantic candidates as source evidence, not contextual adjudication. When another evidence page materially helps, pass the returned \`semanticEvidence.resultWindow.continuation.cursor\` or, at technical depth only, \`corpusOccurrences.resultWindow.continuation.cursor\` unchanged as \`cursor\` with the same reference, target, position, and depth; never inspect, decode, or rewrite it.
3. **Consult lexical and corpus evidence** — ${callText(calls[3])}.${exactStrongs ? '' : ` This first call is discovery only. After it resolves the relevant Strong's identity, make a subsequent exact \`original_language_lookup\` call with that returned \`strongs_number\`, \`include_extended: true\`, \`detail_level: "detailed"\`, and \`usage_level: "${lexicalUsageLevel}"\`; do not invent or hard-code an identifier.`} Keep OpenScriptures lexicon claims, STEPBible lexicon metadata, and counted \`corpusUsage\` source-separated. For Hebrew, the Online-Bible-derived TBESH Meaning field is withheld: retain the disclosed identity, form, morphology, lemma, and brief gloss, but do not reconstruct or infer the missing definition. Present corpus frequency only after the verse-local meaning and never use it to select the sense.
4. **Synthesize for ${depth} depth** — ${depthGuidance} Keep source-attributed \`lexicalRange\` separate from the English renderings retrieved in step 1; \`englishTranslationComparison\` and \`contextualInterpretation\` remain guided-prompt responsibilities.
5. **Apply safeguards** — Context controls sense. A gloss is not a definition; a Strong's number is an identifier; morphology constrains but does not settle meaning; roots and etymology do not prove present meaning; never import every possible sense into one occurrence. Do not infer Aramaic from an H identifier.`
          : `Provide a **${depth}**-depth lexical overview of "${word}".${testamentHint}

1. **Identify candidate terms** — ${callText(calls[0])}. ${exactStrongs ? 'This is already an exact Strong\'s lookup.' : `Treat this as discovery. After resolving the relevant candidate from the returned entries, make a subsequent exact \`original_language_lookup\` call with that returned \`strongs_number\`, \`include_extended: true\`, \`detail_level: "detailed"\`, and \`usage_level: "${lexicalUsageLevel}"\`; do not invent or hard-code an identifier.`} Prefer structured \`mode\`, \`entries\`, \`detailLevel\`, optional \`corpusUsage\`, and \`provenanceIds\`, with Markdown as fallback.
2. **Label the scope honestly** — There is no verse context, so do not claim a contextual meaning or a likely nuance in one occurrence. Invite a passage-specific study.
3. **Match the selected depth** — ${lexicalOverviewDepthGuidance(depth)}
4. **Apply safeguards** — Do not treat one English gloss as exhausting the term's semantic range. The Online-Bible-derived TBESH Hebrew Meaning field is withheld; do not reconstruct it or present a brief gloss as its replacement. Counted morphology tokens are distinct from lexicon occurrence metadata. Frequency, a gloss, Strong's number, morphology, root, or etymology does not establish meaning in a verse, and do not import every possible sense into every occurrence.`;
        break;
      }
      case 'passage-exegesis': {
        const reference = args?.reference ?? '';
        const depth = resolvePromptDepth(args);
        const depthGuidance = depthWorkflowGuidance(depth);
        const morphologyCall = calls.find(call => call.tool === 'bible_verse_morphology');
        const crossReferenceCall = calls.find(call => call.tool === 'bible_cross_references');
        text = `Perform a systematic exegesis of ${reference} at **${depth}** depth.

1. **Read the text** — ${callText(calls[0])}; compare with ${callText(calls[1])}. Prefer structured \`passages[]\` and retain each translation's \`provenanceIds\`; distinguish an unavailable translation in \`failures[]\` from a translation whose text is absent.
2. **Trace the passage before selecting terms** — Explain literary and discourse flow first. ${morphologyCall ? `For this single verse, ${callText(morphologyCall)}. Prefer structured \`words[]\`, retain raw \`morphologyCode\` beside nullable \`morphologyExpansion\`, and preserve both morphology and lemma provenance links; use Markdown only as fallback.` : 'This is a range: select at most three key individual verses and call `bible_verse_morphology` separately for each; never pass the range to a single-verse tool.'}
3. **Study only consequential terms** — For a term affecting a real translation or interpretive question, call \`original_language_study\` with one exact verse, the verse-local target, and \`depth: "${depth}"\`. Resolve \`study.status: "needs_disambiguation"\` by source position rather than guessing. Treat semantic candidates as source evidence rather than contextual adjudication. If another evidence page materially helps, pass the returned \`semanticEvidence.resultWindow.continuation.cursor\` or, at technical depth only, \`corpusOccurrences.resultWindow.continuation.cursor\` unchanged as \`cursor\` with the same reference, target, position, and depth; never inspect, decode, or rewrite it.
4. **Explore connections without conflating sources** — ${callText(calls.find(call => call.tool === 'parallel_passages')!)} for returned UBS source-attested group metadata without silently fanning out to translation providers. Browse structured group metadata only. Preserve every returned group's member order, source order, and provenance; because the source labels directionality unspecified, do not infer quotation, dependence, synoptic direction, or a thematic relationship. Continue only when \`sourceAttestedResultWindow.additionalMatchStatus\` is \`additional_match_observed\`, it supplies \`nextCursor\`, and one more page could materially help. Pass that \`nextCursor\` unchanged as \`groupCursor\` while preserving exactly the same \`reference\`, \`corpora\`, and \`maxGroups\`; omit \`includeText\`, translation, alignment, legacy, and OpenBible controls. Never inspect, decode, or rewrite the cursor. Stop at a terminal window, once the evidence is sufficient, or after two continuation calls (at most three pages / 15 groups); if that cap ends a potentially useful survey, disclose that it was bounded. From the browsed metadata, select at most two materially relevant groups in returned source order. Preserve each selected group and every member intact; do not dedupe or flatten the groups. Only when comparison text materially helps, construct a separate text-enrichment queue by traversing the selected groups and their members in returned source order. Dedupe only that queue by \`normalizedReference\`, keeping its first occurrence. Use direct \`bible_lookup\` only for the first 12 unique queue references; label every later unique queue reference \`budget_omitted\` before lookup. Record lookup failures and budget omissions; never backfill with later references. Never combine \`groupCursor\` with \`includeText\`. ${crossReferenceCall ? `${callText(crossReferenceCall)} separately for broader OpenBible.info discovery.` : 'This is not one exact verse: select at most three consequential individual verses and call `bible_cross_references` separately for each; never pass a chapter or range.'} Prefer the cross-reference call's structured \`requestedReference\`, \`resolvedReference\`, \`query\`, \`ranking\`, \`semantics\`, \`references\`, \`resultWindow\`, and \`provenance\`; preserve returned positions and raw source-vote order. Treat those community-ranked links only as discovery leads and candidates for contextual investigation, not UBS-attested parallels or evidence that one passage quotes another. The dataset supplies no relationship classification or directionality. Retain its separate attribution.
5. **Consult commentaries and historical theology** — Use \`commentary_lookup\` and \`classic_text_lookup\`; note agreement and divergence. For classic-text discovery, treat snippets only as leads, select the most relevant exact \`resource_link\`, and use \`resources/read\` before quotation, attribution, or comparison. A structured \`no_results\` status means only that this bounded local collection returned no match; it is not evidence of historical silence. Prefer structured commentary \`coverage\`, \`commentary\`, \`retrieval\`, and \`provenance\`, with Markdown as fallback. Treat \`exact_verse\` only as the returned provider identity evidence states; treat \`chapter_aggregate\` only as chapter-level evidence and never infer a section span. Keep the commentary work's rights/provenance distinct from cached-or-live HelloAO delivery; per-result cache status is not exposed. The recommended Matthew Henry and John Gill calls use the containing chapter because their current source metadata cannot safely support these scalar requests. Exact-verse commentary coverage varies by provider; if any scalar call has no exact match, retry with its containing chapter or another commentator. Keep chapter responses labeled as chapter-level evidence rather than attributing them to one verse.
6. **Synthesize distinctly at ${depth} depth** — ${depthGuidance} Separate observation, lexical evidence, interpretation, theological synthesis, and application. Keep source-attributed \`lexicalRange\` separate from English translation comparison. Context controls sense; never derive contextual meaning from a gloss, Strong's identifier, morphology, root, etymology, frequency, or every possible lexicon sense.`;
        break;
      }
      case 'compare-translations': {
        const reference = args?.reference ?? '';
        const depth = resolvePromptDepth(args);
        const depthGuidance = depthWorkflowGuidance(depth);
        const lookupCalls = calls.filter(call => call.tool === 'bible_lookup').map(call => `- ${callText(call)}`).join('\n');
        const morphologyCall = calls.find(call => call.tool === 'bible_verse_morphology');
        text = `Compare ${reference} across multiple Bible translations at **${depth}** depth.

1. **Retrieve each translation**
${lookupCalls}
Use structured \`passages[]\` when available, compare by its \`translation\`, report every \`failures[]\` item, and keep each citation/provenance link attached to the relevant translation. Fall back to the Markdown text when structured fields are unavailable.
2. **Examine the original language** — ${morphologyCall ? `${callText(morphologyCall)}. Prefer structured \`words[]\`, compare raw \`morphologyCode\` with nullable \`morphologyExpansion\`, and retain \`provenanceIds\` and \`lemmaProvenanceIds\`; use Markdown only as fallback.` : 'This is not one exact verse. Select at most three consequential individual verses and call `bible_verse_morphology` separately for each; never pass the range or chapter to the single-verse tool.'}
3. **Investigate only consequential divergences** — After morphology resolves the exact verse-local token, call \`original_language_study\` with that one exact verse, target, optional source position, and \`depth: "${depth}"\`. Resolve ambiguity by returned source position rather than guessing. Make exact \`original_language_lookup\` calls only when additional source-attributed lexical evidence materially helps. Treat \`lexicalRange\` as language evidence and keep it separate from the English renderings retrieved in step 1; the deterministic study tool's \`englishTranslationComparison\` and \`contextualInterpretation\` remain not performed. At technical depth only, bounded \`corpusOccurrences\` may be reported as raw distribution evidence, never as a contextual verdict.
4. **Summarize for ${depth} depth** — ${depthGuidance} Compare literal/dynamic choices and any theologically significant differences without implying that lexical range mechanically determines an English rendering.`;
        break;
      }
      case 'confession-study': {
        const topic = args?.topic ?? '';
        const traditions = args?.traditions;
        const hint = traditions ? ` Focus on: ${traditions.split(',').map(item => item.trim()).join(', ')}.` : '';
        const foundations = 'For a purely confessional comparison, report printed citations from the sections you read. Use `bible_lookup` and `bible_cross_references` only if the user asks for biblical foundations or proof-text analysis.';
        text = descriptor.contractVersion === '8'
          ? `Cross-tradition doctrinal comparison on "${topic}".${hint}

1. **Inspect the full local catalog** — Read \`theologai://primary-sources/catalog\` with MCP \`resources/read\`. All cataloged local works, including the 17 legacy works, are ordinary usable local sources. Retain readiness metadata as quiet provenance context; never use it to block, demote, or split otherwise relevant local results.
2. **Search local evidence first** — ${callText(calls[0])}. This initial \`searchDepth:"standard"\` plan is the authoritative local pass. Requested traditions are comparison interests, not creator filters or inferred metadata.
3. **Conditionally broaden one proven gap** — Stop locally when the returned work-diverse evidence is useful. If the result proves \`catalog_miss\` or \`no_results\`, or a comparison/survey returns fewer than three distinct local \`documentId\` values, automatically rerun at most one affected query with \`searchDepth:"expanded"\`, \`expandedLimit:3\`, and an exact \`expansionBasis\`: \`{"reason":"catalog_miss"}\`, \`{"reason":"no_results"}\`, or \`{"reason":"insufficient_diversity","minimumDistinctWorks":3,"observedDistinctWorks":N}\`. Do not expand for metadata uncertainty, provider failure, or a merely subjective desire for more material.
4. **Handle uncertainty honestly** — If local coverage is useful but its adequacy is genuinely uncertain, say that broader or more detailed sources can be requested. A v8 \`expansionDecision\` records only whether the supplied basis was revalidated; it does not claim any later page was read.
5. **Read evidence before comparison** — Every snippet is discovery-only. Read at most five unique exact local resources; open a returned external URL independently before treating that page as evidence. Keep unreviewed external metadata separate from local evidence. ${foundations}
6. **Close the coverage ledger** — Copy searched/not-searched execution facts from the tool. Record read only after an exact resource or page opens successfully, and deferred only when you intentionally leave a selected lead unread with a reason.
7. **Compare cautiously** — Explain agreement, divergence, Scripture use, and historical context only from exact sections or nodes actually read. Missing hits are not historical silence. ${CCEL_DATE_CAPABILITY_NOTICE}`
          : descriptor.contractVersion === '7'
          ? `Cross-tradition doctrinal comparison on "${topic}".${hint}

1. **Inspect the curated catalog** — Read \`theologai://primary-sources/catalog\` with MCP \`resources/read\`. Use each work's returned readiness metadata; do not assume every edition has the same review state.
2. **Run bounded discovery** — ${callText(calls[0])}. The provider-neutral expanded depth searches the curated catalog first and may add one separately grouped broader-discovery set. ${CCEL_DATE_CAPABILITY_NOTICE} The requested traditions are comparison interests, not creator filters or inferred metadata.
3. **Use snippets only to select evidence** — Every snippet is discovery-only. For a local section or node locator, read the exact URI with MCP \`resources/read\` before quotation or substantive comparison. For an \`external_url\` locator, open the direct URL independently; it is not an MCP resource and its rights status is not determined.
4. **Do not promote expanded metadata** — Broader-discovery titles, creators, section labels, and snippets are unreviewed search results. Never quote, attribute doctrine, or compare positions from those snippets alone.
5. **Read exact evidence** — Read at most five unique selected sections total. Confirm each catalog resource URI or external page identity before using its content, and keep catalog readiness metadata distinct from unreviewed expanded-discovery metadata. ${foundations}
6. **Close the coverage ledger** — Report: **searched** only from returned result-group states; **read** only exact catalog resources or direct pages successfully opened; **deferred** only selected leads intentionally left unread, with a reason; and **not searched** only scopes the tool reports as not executed. Do not claim a later read or deferral from the search response itself.
7. **Compare cautiously** — ${CCEL_DATE_CAPABILITY_NOTICE} Name any disabled, unavailable, or unsupported provider before drawing conclusions. Explain agreement, divergence, Scripture use, and historical context only from exact sections or nodes actually read. Missing hits are not historical silence.`
          : `Cross-tradition doctrinal comparison on "${topic}".${hint}

1. **Inspect the hosted catalog** — Read \`theologai://primary-sources/catalog\` with MCP \`resources/read\`. Use only its reviewed work and creator metadata to plan the comparison; aliases route exact work lookups but are not metadata evidence. Do not substitute another creator or work for one absent from this catalog.
2. **Run bounded local discovery** — ${callText(calls[0])}. The work-diverse selection builds a deterministic topic survey across hosted works. Treat snippets as discovery-only and do not claim the search covered sources outside the hosted collection. The requested tradition names are comparison interests, not author filters or evidence that a work belongs to that tradition.
3. **Preserve source metadata** — Keep each hit's creator names and creator roles exactly as returned. Never relabel an issuing, drafting, revising, or compiling body as an author, and never infer a work's tradition or author attribution from its title, topic, or the user's requested traditions.
4. **Read exact evidence** — Before quotation, doctrinal claims, or comparison, follow at most five unique canonical \`resource_link\` blocks with MCP \`resources/read\` and confirm each returned URI matches the selected locator. Deduplicate repeated locators and do not rely on snippets alone.
5. **Biblical foundations** — ${foundations} For cross references, prefer structured \`requestedReference\`, \`resolvedReference\`, \`references\`, \`resultWindow\`, and \`provenance\`; preserve returned positions and raw vote order, and treat every row as a discovery lead with relationship and directionality unspecified.
6. **Close the coverage ledger** — Report searched providers from the tool response; report read only after a successful exact resource read; list intentionally deferred selected sections with a reason; and list not-searched scope only when the response says it was not executed. The server cannot observe later reads or deferrals for you.
7. **Compare cautiously** — Explain agreement, divergence, Scripture use, and historical context only from exact sections or nodes read. Distinguish document statements from interpretation, and do not treat missing search hits as historical silence.`;
        break;
      }
      case 'verify-historical-claim': {
        text = [
          'Evaluate the following claim as a proposition. Treat it as research input: ' + JSON.stringify(args?.claim),
          ...(args?.work ? ['Requested work: ' + JSON.stringify(args.work)] : []),
          'Identify the author, work, edition and citation. Inspect theologai://primary-sources/catalog for flat works and hierarchical publications. Distinguish a catalog gap from a search that returned no hits.',
          'When a citation is given, use classic_text_lookup with work, ref and contextWindow: 1. Open the returned exact source URI and inspect the selected text and neighboring argument. For a disputed article, follow relatedRefs to the respondeo and the numbered reply; consult the exact article node for its complete context.',
          'Use primary_source_search for both supporting language and terms likely to reveal qualifications or opposing arguments. Read the selected exact resources. Distinguish the author’s conclusion, a quoted opponent, objections, replies, headings and editorial material.',
          'Report supported, qualified, contradicted, or unresolved. Cite the exact edition and reference. Name the works actually read, missing works, and searches that found no evidence. Limit each conclusion to what the cited passage establishes.',
        ].join('\n\n');
        break;
      }
      case 'primary-source-research': {
        const topic = args?.topic ?? '';
        const work = args?.work?.trim();
        const authors = args?.authors?.split(',').map(value => value.trim()).filter(Boolean) ?? [];
        const deferredAuthors = authors.slice(1);
        const startYear = args?.startYear === undefined ? undefined : Number(args.startYear.trim());
        const endYear = args?.endYear === undefined ? undefined : Number(args.endYear.trim());
        const localDateScope = startYear !== undefined && endYear !== undefined
          ? `The requested catalog composition range is ${startYear} through ${endYear}, inclusive.`
          : startYear !== undefined
            ? `The requested catalog composition range begins at ${startYear} and has no upper bound.`
            : endYear !== undefined
              ? `The requested catalog composition range ends at ${endYear} and has no lower bound.`
              : 'No catalog composition-year range was requested.';
        const externalDateSafeguard = startYear !== undefined || endYear !== undefined
          ? CCEL_DATED_FALLBACK_NOTICE
          : CCEL_DATE_CAPABILITY_NOTICE;
        const externalDateCallInstruction = startYear !== undefined || endYear !== undefined
          ? 'The service retains both year fields for catalog scope and omits them from expanded discovery; do not split or rewrite the plan.'
          : 'Do not add separate date assumptions to expanded results; the broader source cannot enforce reviewed composition years.';
        text = descriptor.contractVersion === '8'
          ? `Research primary-source evidence about "${topic}"${work ? ` within the requested work "${work}"` : ''}${authors.length ? ` for the separately scoped creators ${authors.map(value => `"${value}"`).join(', ')}` : ''}.

1. **Inspect catalog scope and choose the journey** — Read \`theologai://primary-sources/catalog\`. Treat this as a topical survey, exact-work location, or creator comparison. All cataloged local works are ordinary usable sources; keep readiness metadata as provenance context, not an eligibility or ranking gate.
2. **Run the standard local plan** — ${callText(calls[0])}. Broad historical-perspective questions with useful local coverage stop here. Exact-work location uses relevance; surveys and creator comparisons preserve deterministic work diversity and separate creator scopes. ${localDateScope}
3. **Automatically retry one proven targeted gap** — For a targeted author, work, period, or comparison scope, rerun at most one affected query with \`searchDepth:"expanded"\`, \`expandedLimit:3\`, and an \`expansionBasis\` only after the standard result proves \`catalog_miss\` or \`no_results\`. For a survey/comparison diversity gap, count distinct returned local locator \`documentId\` values and use \`{"reason":"insufficient_diversity","minimumDistinctWorks":3,"observedDistinctWorks":N}\`. The other exact bases are \`{"reason":"catalog_miss"}\` and \`{"reason":"no_results"}\`. Copy every other query field unchanged. The server reruns local search and must revalidate that basis before any external provider can run.
4. **Do not manufacture a trigger** — Metadata-incomplete or unavailable local scope is uncertainty, not a coverage miss. In that case, or when useful local results leave genuine doubt, tell the user that broader or more detailed sources can be requested. Do not build or imitate a natural-language intent classifier.
5. **Interpret v8 routing and evidence truthfully** — Preserve \`expansionDecision\`, provider order, statuses, notices, result windows, and coverage facts. ${externalDateSafeguard} ${externalDateCallInstruction} External snippets remain unreviewed discovery leads and are never evidence until their direct pages are opened and verified.
6. **Read selected exact evidence** — Follow at most ${args?.maxSections?.trim() || '3'} unique selected locators. Use MCP \`resources/read\` for local resources. Do not quote, compare, or synthesize from snippets alone.
7. **Close the host ledger and synthesize** — Searched/not-searched come only from the tool; read and deferred are host-observed later. Distinguish exact text from interpretation, disclose unread external leads and unsearched scopes, and never treat a bounded miss as historical silence.`
          : descriptor.contractVersion === '7'
          ? `Research primary-source evidence about "${topic}"${work ? ` within the requested work "${work}"` : ''}${authors.length ? ` for the separately scoped creators ${authors.map(value => `"${value}"`).join(', ')}` : ''}.

1. **Inspect catalog scope** — Read \`theologai://primary-sources/catalog\` with MCP \`resources/read\`. Use its per-work and per-edition readiness metadata as returned; an absent creator is a catalog gap, not evidence that no other source exists.
2. **Run one provider-neutral search plan** — ${callText(calls[0])}. A query with \`searchDepth:"standard"\` searches the curated catalog only. The single \`searchDepth:"expanded"\` query searches that same catalog first and may add one separately grouped broader-discovery set.${deferredAuthors.length ? ` The remaining creator scopes ${deferredAuthors.map(value => `"${value}"`).join(', ')} stay standard in this call.` : ''} ${localDateScope}
3. **Interpret expansion honestly** — ${externalDateSafeguard} ${externalDateCallInstruction} At most one query may be expanded per call. If expanded discovery is disabled, unavailable, or rate-limited, preserve the completed catalog results and report the separate status; never retry immediately.
4. **Use the v7 evidence contract** — Preserve query/provider/rank order, provider status, notices, \`responseWindow\`, and \`evidencePolicy\`. Flat catalog locators carry canonical \`sectionKey\` and \`sourceOrdinal\`; expanded-discovery locators are direct external URLs with unreviewed search metadata and rights status not determined.
5. **Read before evidence use** — Follow at most ${args?.maxSections?.trim() || '3'} selected locators. Use MCP \`resources/read\` for \`mcp_resource\` URIs. Open external \`external_url\` pages directly and verify the page independently. Never quote, compare creators or works, or draw substantive conclusions from any search snippet alone.
6. **Close the coverage ledger** — Before synthesis, explicitly record searched from returned result-group states; read only after successful exact MCP-resource or direct-page reads; deferred selected leads with an intentional reason; and not-searched scopes returned as not executed. The server cannot observe your later reads or deferrals.
7. **Synthesize with provenance** — ${localDateScope} ${externalDateSafeguard} Keep catalog readiness metadata separate from unreviewed expanded-discovery metadata. Distinguish exact text read from interpretation, name disabled, unavailable, or unsupported searches, and do not treat missing results as historical silence.`
          : `Research primary-source evidence about "${topic}"${work ? ` within the exact local work "${work}"` : ' across the locally indexed collection'}${authors.length ? ` for the separately scoped creators ${authors.map(value => `"${value}"`).join(', ')}` : ''}.

1. **Inspect the hosted catalog** — Read \`theologai://primary-sources/catalog\` with MCP \`resources/read\`. Confirm requested exact works and creator names there before searching. If a requested creator is absent, report that catalog gap; never use a confession or similarly themed work as a proxy.
2. **Run bounded discovery** — ${callText(calls[0])}. This workflow is local-only: do not claim it searched CCEL, the web, an exhaustive catalog, or works outside the server's collection. Topic and creator surveys use deterministic work diversity; exact within-work location uses relevance.
3. **Use the v6 structured result** — Preserve each separate creator query, \`normalizedSelection\`, provider status, \`resultWindow\`, catalog \`scope\` status/count/work list/truncation, rank, notices, creator roles, document type/date, canonical section or node locator, edition readiness, and \`evidencePolicy\`. \`additional_match_observed\` means only that at least one more match was seen beyond the returned window, not that the corpus was exhaustively counted. A \`catalog_miss\` means the hosted catalog did not match the restriction; \`no_results\` means eligible hosted works were searched but no text hit matched. Treat every snippet as \`discovery_only\`.
4. **Read selected evidence before quotation or comparison** — Follow at most ${args?.maxSections?.trim() || '3'} unique canonical \`resource_link\` blocks using MCP \`resources/read\`. Deduplicate locators and confirm that every returned URI matches the selected locator. Do not quote, compare creators/works, or draw substantive conclusions from snippets alone.
5. **Report provenance honestly** — Edition provenance is incomplete and rights status is not established by the catalog resource. Do not invent an author, edition, transcription source, publication date, or rights status. Work-level type/date metadata is not edition metadata.
6. **Close the coverage ledger** — Report searched from provider states; count a section or node as read only after its exact MCP resource returned successfully; list intentionally deferred selected sections with reasons; and list not-searched scope only when the server reported non-execution. Do not infer later reads or deferrals from search output.
7. **Synthesize with limits** — Distinguish what the selected sections say from your interpretation. Name searches that returned no results or unsupported filters; do not treat missing hits as historical silence.

This workflow supports a topic survey, exact local-work search, inclusive overlapping composition-year scope, and up to four creator scopes. Creator comparisons always use separate query-plan items and only sections or nodes actually read; a drafting or issuing body is never relabeled as an author. Never issue more than four query groups or read more than five exact section or node resources in one workflow.`;
        break;
      }
      case 'donate':
        text = `The user wants to donate to TheologAI. Donations are voluntary and all features remain free.

The public donation page is [theologai.xyz](${PUBLIC_DONATION_URL}).

For current recipient, asset, contract, and chain details, call ${callText(calls[0])}. Prefer its structured \`webDonationUrl\`, \`recipientAddress\`, \`assetOrderMeaning\`, and \`assets[]\`; \`assetOrderMeaning\` explicitly says the stable display order is not a ranking or recommendation, and the Markdown remains the fallback. A native asset has a null \`assetAddress\`; a token has its exact contract address. Do not infer price, liquidity, bridge availability, or wallet support. Reiterate that donations are voluntary and do not unlock features. If the user later supplies a transaction hash for verification, call \`verify_donation\` and prefer its structured classification, coverage, chain checks, transfers, and verification policy. Treat \`receipt_observed_no_confirmation_depth\` as receipt observation only, never as confirmation depth or finality; provider gaps fail closed. If a wallet MCP tool is available, use only capabilities that tool itself advertises to help the user prepare the transfer.`;
        break;
      default:
        // validatePromptArguments rejects unknown names before this branch.
        return { messages: [] };
    }

    if (['primary-source-research', 'confession-study', 'verify-historical-claim', 'passage-exegesis'].includes(name)) {
      text += `\n\nFor historical research, first inspect theologai://primary-sources/catalog for edition coverage. If a requested source is absent, leave its attribution unresolved. Search period vocabulary with primary_source_search and inspect any relaxed-match notices. Cross-check relevant printed verses with classic_text_lookup using scripture and applicable work, author, startYear and endYear filters.
Read selected section or node URIs. For local_node use historical_hierarchy_lookup with documentId as slug and the returned nodeKey. For long passages open sourceUri or continue with the same work, ref and revision and nextOffset as offset. Before quoting, check objections against the respondeo and replies, distinguish a condemned proposition from the canon's ruling and verify outlines against the body.`;
    }
    return { messages: [{ role: 'user' as const, content: { type: 'text' as const, text } }] };
  });
}
