import { createHash } from 'node:crypto';

// Schema 0011 / transform 14 describes a layout shared by distinct corpora.
// These pins verify the selected inventory. They never select a deployment.
const DECEMBER_8_PACKS = [
  'theologai-core-eight', 'theologai-historical-spine-early', 'theologai-historical-spine-later',
  'theologai-norton-1561', 'theologai-research-editions',
];
export const SPINE_PACK_3_ID = 'theologai-historical-spine-pack-3';

const DECEMBER_8_CORPUS = {
  identity: 'd9c0e2d1669ee9b8e7547c30f1655cc24354702c60d108a7412297ac9f52c40c',
  countsSha256: '31e4a1bf1aa60c4f21d16258d7bb0e71198491d84fc5d46f3594aba6da62a2b5',
  graceMatches: 872, historicalSourceRows: 14_650, baseRows: 865_370,
  packIds: DECEMBER_8_PACKS,
  counts: { editions: 24, deliveryProfiles: 24, sections: 2875 },
} as const;

export const PACK_3_CORPUS = {
  identity: '8415b7e87c40ca50266c181c6467eb74a0827376deb10b490f291bf8733313a4',
  countsSha256: '60bfdfb8b230b2550a54bc29b10a580a23b1bb88342265950b8ce0662ab9b5b3',
  graceMatches: 889, historicalSourceRows: 15_006, baseRows: 865_600,
  packIds: [...DECEMBER_8_PACKS, SPINE_PACK_3_ID].sort(),
  counts: { editions: 28, deliveryProfiles: 28, sections: 2988 },
} as const;

export function passageCorpusExpectations(
  schema: string, identity: string, expectedCounts?: Record<string, number>,
) {
  const profile = [DECEMBER_8_CORPUS, PACK_3_CORPUS].find(item => item.identity === identity);
  if (schema !== '0011_historical_passage_index') {
    if (profile || expectedCounts?.historical_passages !== undefined) throw new Error('Passage corpus schema mismatch');
    return undefined; // Retain pre-passage schema checks.
  }
  if (!profile) throw new Error(`Unknown transform 14 corpus identity: ${identity}`);
  // SQL builders also accept counts separately from the identity. Reject
  // missing or crossed inventories before emitting any readiness query.
  if (expectedCounts) {
    const digest = createHash('sha256').update(JSON.stringify(Object.entries(expectedCounts).sort())).digest('hex');
    if (digest !== profile.countsSha256) throw new Error('Passage corpus count inventory does not match identity');
  }
  return profile;
}
