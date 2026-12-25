#!/usr/bin/env tsx

import { passageCorpusExpectations } from './passage-corpus-expectations.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileAtomically } from './atomic-publication.js';
import { computeD1CorpusIdentity, type DataManifest } from './d1-corpus-identity.js';
import type { BiblicalLanguageUnicodeCorrectionLedger } from './biblical-language-unicode-correction.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = 'data/data-manifest.json';
const LEDGER_PATH = 'data/biblical-languages/UNICODE-CORRECTION.json';
const EXPECTED_IDENTITIES = Object.freeze({
  5: '93ae4ca3c09493cf02a6b48154c991c133fd6ce235119fc4b8cba0256a36f881',
  6: 'c334b4b91c3a7c334a9425937c7f99473f27014ddae6cea377ee38bd578a6707',
  7: '3708bf7e3ab903c409453fdf4fdac1b68848547f91f0b516855dd21765de4796',
  8: '2db6c370a75ce5818db6c6cdbdb1d80d6333b99e7e4ccf956c9304a78177d77b',
  9: '4e182bfd2953fe06e7c8d7e13a705988e85b5a58001e7fe72440333d34f6d442',
  10: '29a4a7faec2a960f06bfc026a319df8c08b495bb7ad82831fb62d3a3586643a4',
  12: '874bc91e8068d6c70b7ead5e386b043a1b7569e5ef22a68926313b8efd8c3946',
  13: 'ef42dfff4fda29d708f2bd340bbd4463ab4a128408651cea887a97bc28199bb1',
} as const);
const HISTORICAL_CATALOG_INPUTS = Object.freeze([
  'data/historical-document-catalog-provenance.json',
  'data/historical-document-catalog.json',
] as const);

export interface UnicodeManifestFinalization {
  manifest: DataManifest;
  identity: string;
  transformVersion: 5 | 6 | 7 | 8 | 9 | 10 | 12 | 13 | 14;
  changedPaths: string[];
}

function sha256(root: string, path: string): string {
  return createHash('sha256').update(readFileSync(join(root, path))).digest('hex');
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function buildFinalizedBiblicalLanguageUnicodeManifest(
  root: string,
  sourceManifest: DataManifest,
  ledger: BiblicalLanguageUnicodeCorrectionLedger,
): UnicodeManifestFinalization {
  const manifest = structuredClone(sourceManifest);
  const sourceTransformVersion = manifest.materializations.d1.transformVersion;
  assert([3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14].includes(sourceTransformVersion), 'Unexpected pre-correction D1 transform version');
  const transformFourteen = sourceTransformVersion === 14;
  const transformThirteen = sourceTransformVersion === 13 || transformFourteen;
  const transformTwelve = sourceTransformVersion === 12 || transformThirteen;
  const transformTen = sourceTransformVersion === 10 || transformTwelve;
  const transformNine = sourceTransformVersion === 9 || transformTen;
  const transformEight = sourceTransformVersion === 8;
  const transformSeven = sourceTransformVersion === 7;
  const expectedSchema = transformFourteen ? '0011_historical_passage_index' : transformThirteen ? '0010_active_aquinas_hierarchy_publication' : transformTwelve ? '0009_candidate_c_sectioned_publications' : transformTen ? '0008_historical_hierarchy_publications' : transformNine ? '0006_historical_source_packs'
    : transformEight ? '0005_historical_section_identity_delivery'
    : transformSeven ? '0004_ubs_hebrew_semantics' : '0003_original_language_usage';
  assert(manifest.schemaVersion === expectedSchema,
    `Unicode correction must retain schema ${expectedSchema.slice(0, 4)}`);
  assert(manifest.materializations.d1.identityVersion === 1, 'Unicode correction must retain identity version 1');
  assert(manifest.materializations.d1.migrations.length === (transformFourteen ? 11 : transformThirteen ? 10 : transformTwelve ? 9 : transformTen ? 8 : transformNine ? 6 : transformEight ? 5 : transformSeven ? 4 : 3)
    && manifest.materializations.d1.migrations[0].path === 'migrations/0001_initial_schema.sql'
    && manifest.materializations.d1.migrations[1].path === 'migrations/0002_ubs_parallel_passages.sql'
    && manifest.materializations.d1.migrations[2].path === 'migrations/0003_original_language_usage.sql'
    && (!transformSeven && !transformEight || manifest.materializations.d1.migrations[3].path === 'migrations/0004_ubs_hebrew_semantics.sql')
    && (!(transformEight || transformNine) || manifest.materializations.d1.migrations[4].path === 'migrations/0005_historical_section_identity_delivery.sql')
    && (!transformNine || manifest.materializations.d1.migrations[5].path === 'migrations/0006_historical_source_packs.sql')
    && (!transformTen || manifest.materializations.d1.migrations[6].path === 'migrations/0007_historical_hierarchy.sql')
    && (!transformTen || manifest.materializations.d1.migrations[7].path === 'migrations/0008_historical_hierarchy_publications.sql')
    && (!transformTwelve || manifest.materializations.d1.migrations[8].path === 'migrations/0009_candidate_c_sectioned_publications.sql')
    && (!transformThirteen || manifest.materializations.d1.migrations[9].path === 'migrations/0010_active_aquinas_hierarchy_publication.sql')
    && (!transformFourteen || manifest.materializations.d1.migrations[10].path === 'migrations/0011_historical_passage_index.sql'),
  'Unicode correction must retain the reviewed migration set');

  if (sourceTransformVersion >= 6) {
    const manifestPaths = new Set(manifest.files.map(file => file.path));
    const d1Inputs = new Set(manifest.materializations.d1.inputs);
    for (const path of HISTORICAL_CATALOG_INPUTS) {
      assert(manifestPaths.has(path), `Transform 6 must retain historical catalog manifest file: ${path}`);
      assert(d1Inputs.has(path), `Transform 6 must retain historical catalog D1 input: ${path}`);
    }
  }

  const ledgerWasAdded = !manifest.files.some(file => file.path === LEDGER_PATH);
  if (ledgerWasAdded) {
    manifest.files.push({ path: LEDGER_PATH, sha256: sha256(root, LEDGER_PATH) });
  }
  manifest.files.sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0);

  const changed = new Set<string>();
  if (ledgerWasAdded) changed.add(LEDGER_PATH);
  for (const file of manifest.files) {
    const actual = sha256(root, file.path);
    if (file.sha256 !== actual) changed.add(file.path);
    file.sha256 = actual;
  }
  const runtimeCorrections = new Set(ledger.artifacts.map(artifact => artifact.path));
  const allowed = new Set([
    ...runtimeCorrections,
    'data/biblical-languages/SOURCE.json',
    LEDGER_PATH,
    'data/biblical-languages/strongs-metadata.json',
    'data/biblical-languages/stepbible/stepbible-metadata.json',
  ]);
  assert([...changed].every(path => allowed.has(path)),
    `Manifest refresh exceeded the Unicode correction boundary: ${[...changed].filter(path => !allowed.has(path)).join(', ')}`);
  if (sourceTransformVersion === 3) {
    assert(runtimeCorrections.size === 45, 'Unicode ledger runtime-artifact boundary drift');
    assert([...runtimeCorrections].every(path => changed.has(path)), 'Not every reviewed runtime correction changed its manifest hash');
    assert(changed.has('data/biblical-languages/SOURCE.json') && changed.has(LEDGER_PATH)
      && changed.has('data/biblical-languages/strongs-metadata.json')
      && changed.has('data/biblical-languages/stepbible/stepbible-metadata.json'),
    'Unicode provenance artifacts were not all refreshed');
  }

  const transformVersion = transformFourteen ? 14 : sourceTransformVersion === 13 ? 13 : sourceTransformVersion === 12 ? 12 : sourceTransformVersion === 10 ? 10 : sourceTransformVersion === 9 ? 9 : sourceTransformVersion === 8 ? 8 : sourceTransformVersion === 7 ? 7 : sourceTransformVersion === 6 ? 6 : 5;
  manifest.materializations.d1.transformVersion = transformVersion;
  const identity = computeD1CorpusIdentity(manifest);
  if (transformVersion === 14) {
    assert(passageCorpusExpectations(manifest.schemaVersion, identity, manifest.expectedCounts),
      'Missing transform 14 corpus expectations');
  } else {
    assert(identity === EXPECTED_IDENTITIES[transformVersion],
      `Unexpected corrected D1 transform ${transformVersion} identity: ${identity}`);
  }
  return { manifest, identity, transformVersion, changedPaths: [...changed].sort() };
}

export function finalizeBiblicalLanguageUnicodeManifest(
  root = ROOT,
  write = true,
): UnicodeManifestFinalization {
  const manifest = JSON.parse(readFileSync(join(root, MANIFEST_PATH), 'utf8')) as DataManifest;
  const ledger = JSON.parse(readFileSync(join(root, LEDGER_PATH), 'utf8')) as BiblicalLanguageUnicodeCorrectionLedger;
  const result = buildFinalizedBiblicalLanguageUnicodeManifest(root, manifest, ledger);
  if (write) writeFileAtomically(join(root, MANIFEST_PATH), `${JSON.stringify(result.manifest, null, 2)}\n`);
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = finalizeBiblicalLanguageUnicodeManifest();
  console.error(`[finalize-biblical-language-unicode-manifest] D1 transform ${result.transformVersion} identity ${result.identity}`);
}
