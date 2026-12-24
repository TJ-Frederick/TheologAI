import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BiblicalLanguageUnicodeCorrectionLedger } from '../../../scripts/biblical-language-unicode-correction.js';
import { buildD1ReadinessSql } from '../../../scripts/check-remote-d1-readiness.js';
import type { DataManifest } from '../../../scripts/d1-corpus-identity.js';
import {
  buildFinalizedBiblicalLanguageUnicodeManifest,
  finalizeBiblicalLanguageUnicodeManifest,
} from '../../../scripts/finalize-biblical-language-unicode-manifest.js';

const TRANSFORM_14_IDENTITY = '8415b7e87c40ca50266c181c6467eb74a0827376deb10b490f291bf8733313a4';
const CATALOG_INPUTS = [
  'data/historical-document-catalog-provenance.json',
  'data/historical-document-catalog.json',
];

function currentInputs(): { manifest: DataManifest; ledger: BiblicalLanguageUnicodeCorrectionLedger } {
  return {
    manifest: JSON.parse(readFileSync('data/data-manifest.json', 'utf8')) as DataManifest,
    ledger: JSON.parse(readFileSync(
      'data/biblical-languages/UNICODE-CORRECTION.json',
      'utf8',
    )) as BiblicalLanguageUnicodeCorrectionLedger,
  };
}

describe('biblical-language Unicode manifest finalizer', () => {
  it('is read-only-idempotent for the checked-in transform-14 active manifest', () => {
    const before = readFileSync('data/data-manifest.json', 'utf8');
    const result = finalizeBiblicalLanguageUnicodeManifest(process.cwd(), false);

    expect(result).toMatchObject({
      identity: TRANSFORM_14_IDENTITY,
      transformVersion: 14,
      changedPaths: [],
    });
    expect(`${JSON.stringify(result.manifest, null, 2)}\n`).toBe(before);
    expect(readFileSync('data/data-manifest.json', 'utf8')).toBe(before);
  });

  it('distinguishes the December 8 and pack 3 inventories on the same schema and transform', () => {
    const { manifest, ledger } = currentInputs();
    const old = structuredClone(manifest);
    old.files = old.files.filter(file => !file.path.includes('/historical-spine-pack-3'));
    old.materializations.d1.inputs = old.materializations.d1.inputs.filter(path => !path.includes('/historical-spine-pack-3/'));
    Object.assign(old.expectedCounts, {
      documents: 41, document_sections: 5929, historical_document_delivery_profiles: 41,
      historical_section_identities: 5929, historical_source_packs: 6, historical_works: 25,
      historical_editions: 25, historical_source_artifacts: 53, historical_edition_sections: 2875,
      historical_edition_sections_fts: 2875, sections_fts: 5929, historical_passages: 30847,
      historical_scripture_citations: 12173,
    });
    const baseline = buildFinalizedBiblicalLanguageUnicodeManifest(process.cwd(), old, ledger);
    expect(baseline.identity).toBe('d9c0e2d1669ee9b8e7547c30f1655cc24354702c60d108a7412297ac9f52c40c');
    const sql = buildD1ReadinessSql(old.expectedCounts, old.schemaVersion, baseline.identity);
    expect(sql).toContain(`historical_edition_sections_fts MATCH '"grace"') = 872`);
    expect(sql).not.toContain('theologai-historical-spine-pack-3');
    const candidate = buildD1ReadinessSql(manifest.expectedCounts);
    expect(candidate).toContain(`historical_edition_sections_fts MATCH '"grace"') = 889`);
    expect(candidate).toContain('theologai-historical-spine-pack-3');
    expect(() => buildD1ReadinessSql(old.expectedCounts)).toThrow('count inventory');
    expect(() => buildD1ReadinessSql(manifest.expectedCounts, old.schemaVersion, baseline.identity)).toThrow('count inventory');
    expect(() => buildD1ReadinessSql(manifest.expectedCounts, old.schemaVersion, 'f'.repeat(64))).toThrow('Unknown transform 14');
    expect(() => buildD1ReadinessSql(manifest.expectedCounts, '0010_active_aquinas_hierarchy_publication', baseline.identity))
      .toThrow('schema mismatch');
    old.expectedCounts.documents++;
    expect(() => buildFinalizedBiblicalLanguageUnicodeManifest(process.cwd(), old, ledger)).toThrow('Unknown transform 14');
  });

  it('does not downgrade the approved transform-14 materialization', () => {
    const { manifest, ledger } = currentInputs();
    const result = buildFinalizedBiblicalLanguageUnicodeManifest(process.cwd(), manifest, ledger);
    expect(result).toMatchObject({
      identity: TRANSFORM_14_IDENTITY,
      transformVersion: 14,
      changedPaths: [],
    });
  });

  it.each(CATALOG_INPUTS)('rejects transform 14 without required catalog input %s', path => {
    const { manifest, ledger } = currentInputs();
    manifest.materializations.d1.inputs = manifest.materializations.d1.inputs
      .filter(input => input !== path);

    expect(() => buildFinalizedBiblicalLanguageUnicodeManifest(process.cwd(), manifest, ledger))
      .toThrow(`Transform 6 must retain historical catalog D1 input: ${path}`);
  });

  it('rejects an unreviewed downstream transform rather than downgrading it', () => {
    const { manifest, ledger } = currentInputs();
    manifest.materializations.d1.transformVersion = 11;

    expect(() => buildFinalizedBiblicalLanguageUnicodeManifest(process.cwd(), manifest, ledger))
      .toThrow('Unexpected pre-correction D1 transform version');
    expect(manifest.materializations.d1.transformVersion).toBe(11);
  });
});
