import { describe, expect, it } from 'vitest';
import {
  ROLLBACK_REHEARSAL_CONFIRMATION,
  ROLLBACK_REHEARSAL_COMMAND,
  ROLLBACK_REHEARSAL_TARGET,
  createRollbackRehearsalReceipt,
  parseRollbackRehearsalReceipt,
  serializeRollbackRehearsalReceipt,
} from '../../../scripts/production-rollback-rehearsal.js';

const productionDeployment = '423e4567-e89b-42d3-a456-426614174000';
const previewDeployment = '523e4567-e89b-42d3-a456-426614174000';
const productionVersion = '623e4567-e89b-42d3-a456-426614174000';
const previewVersion = '723e4567-e89b-42d3-a456-426614174000';
const productionD1 = '823e4567-e89b-42d3-a456-426614174000';
const previewD1 = '923e4567-e89b-42d3-a456-426614174000';
const headSha = 'a'.repeat(40);

function deployments(deploymentId: string, versionId: string): string {
  return JSON.stringify([
    {
      id: deploymentId,
      created_on: '2026-08-27T10:00:00.000Z',
      versions: [{ version_id: versionId, percentage: 100 }],
    },
    {
      id: ROLLBACK_REHEARSAL_TARGET.deploymentId,
      created_on: '2026-07-29T00:00:00.000Z',
      versions: [{ version_id: ROLLBACK_REHEARSAL_TARGET.workerVersionId, percentage: 100 }],
    },
  ]);
}

function versionView(versionId: string, d1Id: string): string {
  return JSON.stringify({
    id: versionId,
    resources: {
      bindings: [{ name: 'THEOLOGAI_DB', type: 'd1', id: d1Id, database_id: d1Id }],
    },
  });
}

const inventory = JSON.stringify([
  { name: ROLLBACK_REHEARSAL_TARGET.d1Name, uuid: ROLLBACK_REHEARSAL_TARGET.d1Id },
  { name: 'theologai-production-20260811-schema0009-a', uuid: productionD1 },
  { name: 'theologai-preview-20260811-schema0009-a', uuid: previewD1 },
]);

const targetDeployment = JSON.stringify({
  errors: [], messages: [], success: true,
  result: {
    id: ROLLBACK_REHEARSAL_TARGET.deploymentId,
    versions: [{ version_id: ROLLBACK_REHEARSAL_TARGET.workerVersionId, percentage: 100 }],
  },
});

function input(overrides: Partial<Parameters<typeof createRollbackRehearsalReceipt>[0]> = {}) {
  return {
    confirmation: ROLLBACK_REHEARSAL_CONFIRMATION,
    repository: 'TJ-Frederick/TheologAI', workflow: 'Production Rollback Rehearsal', headSha,
    ref: 'refs/heads/main', runId: '123', runAttempt: '1', wranglerVersion: '4.114.0',
    sourceCommit: ROLLBACK_REHEARSAL_TARGET.sourceCommit,
    sourceTree: ROLLBACK_REHEARSAL_TARGET.sourceTree,
    expectedProductionDeploymentId: productionDeployment,
    expectedProductionVersionId: productionVersion,
    expectedPreviewDeploymentId: previewDeployment,
    expectedPreviewVersionId: previewVersion,
    productionBeforeText: deployments(productionDeployment, productionVersion),
    productionAfterText: deployments(productionDeployment, productionVersion),
    productionVersionBeforeText: versionView(productionVersion, productionD1),
    productionVersionAfterText: versionView(productionVersion, productionD1),
    previewBeforeText: deployments(previewDeployment, previewVersion),
    previewAfterText: deployments(previewDeployment, previewVersion),
    previewVersionBeforeText: versionView(previewVersion, previewD1),
    previewVersionAfterText: versionView(previewVersion, previewD1),
    d1InventoryBeforeText: inventory,
    d1InventoryAfterText: inventory,
    targetVersionText: versionView(ROLLBACK_REHEARSAL_TARGET.workerVersionId, ROLLBACK_REHEARSAL_TARGET.d1Id),
    readinessOutputText: '{"status":"passed"}\n', readinessStderrText: '',
    runtimeOutputText: 'worker runtime passed\n', runtimeStderrText: '',
    dryRunOutputText: 'DRY_RUN_SENTINEL: fixed-pr108-dry-run\ndry run completed\n', dryRunStderrText: '',
    npmInstallOutputText: 'npm ci passed\n', npmInstallStderrText: '',
    workerdOutputText: 'workerd passed\n', workerdStderrText: '', targetDeploymentText: targetDeployment,
    ...overrides,
  };
}

describe('production rollback rehearsal verifier', () => {
  it('owns the only permitted recovery command and requires its dry-run flags', () => {
    expect(ROLLBACK_REHEARSAL_COMMAND).toBe('wrangler versions deploy 291f3292-3fa9-44fc-bf6f-b68fd2f4cef6@100 --config wrangler.release.toml --name theologai --dry-run --yes');
    expect(ROLLBACK_REHEARSAL_COMMAND).toContain('--dry-run --yes');
  });

  it('emits a bounded sanitized receipt for an unchanged control plane', () => {
    const receipt = createRollbackRehearsalReceipt(input());
    expect(receipt.status).toBe('passed');
    expect(receipt.provenance.headSha).toBe(headSha);
    expect(receipt.target).toEqual({
      deploymentId: ROLLBACK_REHEARSAL_TARGET.deploymentId,
      workerVersionId: ROLLBACK_REHEARSAL_TARGET.workerVersionId,
      d1Name: ROLLBACK_REHEARSAL_TARGET.d1Name,
      d1Id: ROLLBACK_REHEARSAL_TARGET.d1Id,
    });
    expect(receipt.trafficMutation).toBe(false);
    expect(receipt.evidence.dryRunOutputSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(serializeRollbackRehearsalReceipt(input()).length).toBeLessThan(32 * 1024);
    expect(() => parseRollbackRehearsalReceipt({ ...receipt, unexpected: true })).toThrow(/keys are malformed/);
  });

  it.each([
    ['wrong confirmation', { confirmation: 'REHEARSE' }],
    ['wrong source commit', { sourceCommit: 'a'.repeat(40) }],
    ['wrong source tree', { sourceTree: 'b'.repeat(40) }],
    ['wrong repository', { repository: 'attacker/repo' }],
    ['wrong workflow', { workflow: 'Other Workflow' }],
    ['wrong ref', { ref: 'refs/heads/feature' }],
    ['wrong Wrangler', { wranglerVersion: '4.113.0' }],
    ['wrong run ID', { runId: '0' }],
    ['wrong target version', { targetVersionText: versionView(productionVersion, ROLLBACK_REHEARSAL_TARGET.d1Id) }],
    ['wrong target D1', { targetVersionText: versionView(ROLLBACK_REHEARSAL_TARGET.workerVersionId, productionD1) }],
    ['wrong target deployment', { targetDeploymentText: targetDeployment.replace(ROLLBACK_REHEARSAL_TARGET.deploymentId, productionDeployment) }],
    ['wrong D1 inventory', { d1InventoryBeforeText: JSON.stringify([{ name: 'other', uuid: productionD1 }]) }],
    ['non-distinct active D1 identities', { previewVersionBeforeText: versionView(previewVersion, productionD1), previewVersionAfterText: versionView(previewVersion, productionD1) }],
    ['production traffic drift', { productionAfterText: deployments(productionDeployment, 'a23e4567-e89b-42d3-a456-426614174000') }],
    ['preview D1 drift', { previewVersionAfterText: versionView(previewVersion, productionD1) }],
    ['oversized output', { runtimeOutputText: 'é'.repeat(5 * 1024 * 1024) }],
  ])('fails closed for %s', (_label, override) => {
    expect(() => createRollbackRehearsalReceipt(input(override))).toThrow(/refused/);
  });

  it('rejects a target that appears in either active deployment list', () => {
    expect(() => createRollbackRehearsalReceipt(input({
      productionAfterText: deployments(productionDeployment, ROLLBACK_REHEARSAL_TARGET.workerVersionId),
    }))).toThrow(/refused/);
  });
});

describe('rehearsal D1 allowance', () => {
  const loadReader = () => import(new URL('../../../scripts/pr108-rollback-readiness.mjs', import.meta.url).href);
  const today = () => new Date('2026-12-05T12:00:00Z');
  const plan = { label: 'test', sql: 'SELECT 1', readCeiling: 2_000_000, writeCeiling: 0 };
  const result = { success: true, results: [], meta: { rows_read: 2_000_000, rows_written: 0 } };

  it('uses the measured cost and refuses the next request before dispatch if it cannot fit', async () => {
    const { meteredReader } = await loadReader();
    let calls = 0;
    const { read, meter } = meteredReader('2026-12-05/3650000', () => { calls++; return result; }, today);
    await read(plan);
    await expect(read(plan)).rejects.toThrow('insufficient reserved reads');
    expect(calls).toBe(1);
    expect(meter.rowsRead).toBe(2_000_000);
  });

  it('refuses stale, oversized, undersized, and ambiguous allowances', async () => {
    const { meteredReader } = await loadReader();
    for (const invalid of ['2026-12-04/3650000', '2026-12-05/5000000', '2026-12-05/1000', '2026-12-05/3650000/1']) {
      expect(() => meteredReader(invalid, () => result, today)).toThrow('invalid UTC-day');
    }
  });

  it('stops on an unknown charge, extra attempt, write, or per-query overrun', async () => {
    const { meteredReader } = await loadReader();
    for (const meta of [{}, { rows_written: 1 }, { rows_written: 0, rows_read: 5, total_attempts: 2 },
      { rows_written: 0, rows_read: 2_000_001 }]) {
      const { read, meter } = meteredReader('2026-12-05/3650000', () => ({ ...result, meta }), today);
      await expect(read(plan)).rejects.toThrow('unexpected D1');
      await expect(read(plan)).rejects.toThrow('previous query failed');
      expect(meter.requests).toBe(1);
      expect(meter.rowsRead).toBe(meta.rows_read ?? 0);
      expect(meter.unmeteredRequests).toBe(meta.rows_read === undefined ? 1 : 0);
    }
  });
});
