#!/usr/bin/env tsx
/** Verify that canonical database source files match the tracked manifest. */

import { createHash } from 'crypto';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { assertProvenanceMatches, type SourceMetadata } from './build-ubs-parallel-passages.js';
import {
  parseDataManifest,
  verifyD1Migrations,
  verifyManifestFileChecksum,
  type DataManifest,
} from './d1-corpus-identity.js';
import { verifyBiblicalLanguageSources } from './verify-biblical-language-sources.js';
import {
  parseHistoricalDocumentCatalog,
  parseHistoricalDocumentCatalogProvenance,
} from './historical-document-catalog.js';
import { verifyHistoricalSectionCompatibilityAttestationFromDisk } from './historical-section-compatibility-compiler.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DATA = join(ROOT, 'data');
const MANIFEST_PATH = join(DATA, 'data-manifest.json');

function relativeDataFiles(directory: string, suffix: string): string[] {
  return readdirSync(join(ROOT, directory))
    .filter(file => file.endsWith(suffix))
    .map(file => `${directory}/${file}`);
}

function discoverCanonicalFiles(): string[] {
  return [
    'data/cross-references/cross_references.txt',
    'data/historical-document-catalog.json',
    'data/historical-document-catalog-provenance.json',
    'data/historical-section-compatibility-attestation.json',
    'data/historical-section-compatibility-evidence.json',
    'data/historical-section-key-plan.json',
    'data/biblical-languages/SOURCE.json',
    'data/biblical-languages/UNICODE-CORRECTION.json',
    'data/biblical-languages/strongs-greek.json',
    'data/biblical-languages/strongs-hebrew.json',
    'data/biblical-languages/strongs-metadata.json',
    'data/biblical-languages/stepbible/index.json',
    'data/biblical-languages/stepbible/stepbible-metadata.json',
    'data/biblical-languages/stepbible/morph-codes.json',
    'data/biblical-languages/stepbible-lexicons/metadata.json',
    'data/biblical-languages/stepbible-lexicons/tbesg-greek.txt',
    'data/biblical-languages/stepbible-lexicons/tbesg-greek.json',
    'data/biblical-languages/stepbible-lexicons/tbesh-hebrew.txt',
    'data/biblical-languages/stepbible-lexicons/tbesh-hebrew.json',
    'data/biblical-languages/ubs-open-license/v0.9.2/NATIVE-TO-NORMALIZED-BRIDGE.json',
    'data/biblical-languages/ubs-open-license/v0.9.2/SEMANTIC-COMPILATION-AUDIT.json',
    'data/biblical-languages/ubs-open-license/v0.9.2/SOURCE.json',
    'data/biblical-languages/ubs-open-license/v0.9.2/en/UBSHebrewDic-v0.9.2-en.JSON',
    'data/biblical-languages/ubs-open-license/v0.9.2/en/UBSHebrewDicLexicalDomains-v0.9.2-en.JSON',
    ...relativeDataFiles('data/biblical-languages/stepbible/greek', '.json.gz'),
    ...relativeDataFiles('data/biblical-languages/stepbible/hebrew', '.json.gz'),
    ...relativeDataFiles('data/historical-documents', '.json'),
    'data/historical-source-packs/core-eight/editions/anselm-proslogion-deane-1903.json',
    'data/historical-source-packs/core-eight/editions/athanasius-on-incarnation-robertson-npnf2-v4.json',
    'data/historical-source-packs/core-eight/editions/augustine-confessions-pusey-1838.json',
    'data/historical-source-packs/core-eight/editions/bunyan-pilgrims-progress-part-1.json',
    'data/historical-source-packs/core-eight/editions/calvin-institutes-beveridge-1845.json',
    'data/historical-source-packs/core-eight/editions/irenaeus-against-heresies-anf1-1885.json',
    'data/historical-source-packs/core-eight/editions/john-damascene-exposition-salmond-npnf2-v9.json',
    'data/historical-source-packs/core-eight/editions/wesley-standard-sermons-1771.json',
    'data/historical-source-packs/core-eight/manifest.json',
    'data/historical-source-packs/core-eight/manifest.sha256',
    ...relativeDataFiles('data/historical-source-packs/historical-spine-early/editions', '.json'),
    'data/historical-source-packs/historical-spine-early/manifest.json',
    'data/historical-source-packs/historical-spine-early/manifest.sha256',
    ...relativeDataFiles('data/historical-source-packs/historical-spine-later/editions', '.json'),
    'data/historical-source-packs/historical-spine-later/manifest.json',
    'data/historical-source-packs/historical-spine-later/manifest.sha256',
    ...relativeDataFiles('data/historical-source-packs/historical-spine-pack-3/editions', '.json'),
    'data/historical-source-packs/historical-spine-pack-3/manifest.json',
    'data/historical-source-packs/historical-spine-pack-3/manifest.sha256',
    'data/historical-sources/historical-spine-pack-3.json',
    ...relativeDataFiles('data/historical-source-packs/research-editions/editions', '.json'),
    'data/historical-source-packs/research-editions/manifest.json',
    'data/historical-source-packs/research-editions/manifest.sha256',
    'data/historical-sources/research-editions.json',
    'data/historical-source-packs/norton-1561/manifest.json',
    'data/historical-source-packs/norton-1561/manifest.sha256',
    'data/historical-sources/eebo-tcp/A17662/A17662.xml',
    'data/historical-sources/eebo-tcp/A17662/NORMALIZATION_REPORT.json',
    'data/historical-sources/eebo-tcp/A17662/README.md',
    'data/historical-sources/eebo-tcp/A17662/SOURCE.json',
    'data/historical-sources/eebo-tcp/A17662/norton-1561.edition.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/LOCAL_ACQUISITION_RECEIPT.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/SOURCE_LOCK.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/TOPOLOGY_DISCREPANCY_LEDGER.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/TOPOLOGY_LOCK.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/packages/aquinas-summa-pg-v1/aquinas-summa-pg-v1.prima-secundae.shard-0001.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/packages/aquinas-summa-pg-v1/aquinas-summa-pg-v1.prima.shard-0001.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/packages/aquinas-summa-pg-v1/aquinas-summa-pg-v1.secunda-secundae.shard-0001.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/packages/aquinas-summa-pg-v1/aquinas-summa-pg-v1.secunda-secundae.shard-0002.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/packages/aquinas-summa-pg-v1/aquinas-summa-pg-v1.tertia.shard-0001.json',
    'data/historical-sources/project-gutenberg/aquinas-english-dominican/packages/aquinas-summa-pg-v1/manifest.json',
    'data/parallel-passages/ubs-paratext/LICENSE.md',
    'data/parallel-passages/ubs-paratext/ParallelPassages.xml',
    'data/parallel-passages/ubs-paratext/README.md',
    'data/parallel-passages/ubs-paratext/SOURCE.json',
    'src/data/parallel-passages.json',
    'src/data/ubs-parallel-passages.generated.json',
  ].sort();
}

function checksum(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function gitBlobChecksum(bytes: Buffer): string {
  return createHash('sha1').update(Buffer.concat([
    Buffer.from(`blob ${bytes.length}\0`, 'utf8'),
    bytes,
  ])).digest('hex');
}

const manifest = parseDataManifest(readFileSync(MANIFEST_PATH)) as DataManifest & {
  sources?: Record<string, SourceMetadata>;
};
verifyD1Migrations(ROOT, manifest);
verifyBiblicalLanguageSources(ROOT);
const historicalCatalog = parseHistoricalDocumentCatalog(JSON.parse(readFileSync(
  join(ROOT, 'data/historical-document-catalog.json'),
  'utf8',
)));
parseHistoricalDocumentCatalogProvenance(JSON.parse(readFileSync(
  join(ROOT, 'data/historical-document-catalog-provenance.json'),
  'utf8',
)), historicalCatalog);
verifyHistoricalSectionCompatibilityAttestationFromDisk(ROOT);

const schemaPath = join(ROOT, 'migrations', `${manifest.schemaVersion}.sql`);
if (!existsSync(schemaPath)) {
  throw new Error(`Manifest schema migration does not exist: ${schemaPath}`);
}

const ubsSource = manifest.sources?.ubs_paratext_parallel_passages;
if (!ubsSource) throw new Error('Manifest is missing UBS/Paratext source provenance');
const ubsMetadata = JSON.parse(readFileSync(
  join(ROOT, 'data/parallel-passages/ubs-paratext/SOURCE.json'),
  'utf-8',
)) as SourceMetadata;
assertProvenanceMatches(ubsMetadata, ubsSource);
const ubsXml = readFileSync(join(ROOT, 'data/parallel-passages/ubs-paratext/ParallelPassages.xml'));
if (ubsXml.length !== ubsSource.sourceBytes) {
  throw new Error(`UBS source byte size mismatch: expected ${ubsSource.sourceBytes}, received ${ubsXml.length}`);
}
if (checksum(join(ROOT, 'data/parallel-passages/ubs-paratext/ParallelPassages.xml')) !== ubsSource.sourceSha256) {
  throw new Error('UBS source SHA-256 does not match manifest provenance');
}
if (gitBlobChecksum(ubsXml) !== ubsSource.sourceBlob) {
  throw new Error('UBS source Git blob does not match manifest provenance');
}
if (!/^[0-9a-f]{40}$/.test(ubsSource.sourceCommit)) {
  throw new Error('UBS source commit provenance is not a Git SHA-1');
}

const discovered = discoverCanonicalFiles();
const listed = manifest.files.map(file => file.path);
if (new Set(listed).size !== listed.length) {
  throw new Error('Data manifest contains duplicate paths');
}
if (JSON.stringify(listed) !== JSON.stringify([...listed].sort())) {
  throw new Error('Data manifest paths must be sorted');
}
if (JSON.stringify(listed) !== JSON.stringify(discovered)) {
  const missing = discovered.filter(path => !listed.includes(path));
  const unexpected = listed.filter(path => !discovered.includes(path));
  throw new Error(
    `Canonical source list differs from manifest. Missing: ${missing.join(', ') || 'none'}. ` +
    `Unexpected: ${unexpected.join(', ') || 'none'}.`
  );
}

for (const file of manifest.files) {
  const absolutePath = join(ROOT, file.path);
  if (!existsSync(absolutePath)) throw new Error(`Canonical source file is missing: ${file.path}`);
  verifyManifestFileChecksum(ROOT, file);
}

console.error(`[verify-data-manifest] Verified ${manifest.files.length} canonical source files.`);
