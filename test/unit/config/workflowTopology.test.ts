import { parse } from 'yaml';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
async function readWorkflow(name: string): Promise<string> {
  return readFile(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8');
}

interface Step {
  id?: string;
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  with?: Record<string, string | number | boolean>;
  env?: Record<string, string>;
}
interface Job {
  name?: string;
  needs?: string | string[];
  if?: string;
  'runs-on'?: string;
  'timeout-minutes'?: number;
  environment?: { name: string };
  concurrency?: Record<string, unknown>;
  permissions?: Record<string, string>;
  env?: Record<string, string>;
  outputs?: Record<string, string>;
  steps?: Step[];
  uses?: string;
}
interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  concurrency: { group: string; 'cancel-in-progress': boolean | string };
  jobs: Record<string, Job>;
}
describe('workflow topology', () => {
  it('runs the five required checks without a deployment path on pull requests', async () => {
    const pr = parse(await readWorkflow('pr.yml')) as Workflow;
    expect(Object.values(pr.jobs).map(job => job.name)).toEqual([
      'Test & Build', 'Fresh Checkout & Data', 'Worker Runtime & D1',
      'Node HTTP E2E', 'Applicable MCP Conformance',
    ]);
    for (const job of Object.values(pr.jobs)) {
      expect(job.environment).toBeUndefined();
      expect(job.if).toBeUndefined();
      const checkout = job.steps!.find(step => step.uses?.startsWith('actions/checkout@'))!;
      expect(checkout.with?.['fetch-depth']).toBe(0);
      expect(checkout.with?.['persist-credentials']).toBe(false);
    }
  });

  it('builds once on main and promotes only after the preview smoke test', async () => {
    const workflow = parse(await readWorkflow('deploy.yml')) as Workflow;
    expect(workflow.on).toBe('workflow_dispatch');
    expect(workflow.jobs.build!.if).toBe("github.ref == 'refs/heads/main'");
    expect(workflow.jobs.build!.environment).toBeUndefined();
    expect(workflow.jobs.production!.needs).toEqual(['build', 'preview']);
    for (const role of ['preview', 'production']) {
      const job = workflow.jobs[role]!;
      expect(job.environment).toBe(role);
      const steps = job.steps!;
      const render = steps.findIndex(s => s.run?.includes('worker-release-artifact.mjs render'));
      const upload = steps.findIndex(s => s.run?.includes('wrangler deploy --config'));
      const smoke = steps.findIndex(s => s.run?.includes('release-acceptance.ts'));
      expect(render).toBeGreaterThan(0);
      expect(upload).toBeGreaterThan(render);
      expect(smoke).toBeGreaterThan(upload);
      expect(steps[render]!.env?.MANIFEST).toBe('${{ needs.build.outputs.manifest }}');
      expect(steps[upload]!.run).toContain('--secrets-file');
      expect(steps[smoke]!.env).toBeUndefined();
      expect(steps[smoke]!.run).toContain('--search');
    }
  });

  it('keeps root dependencies and builds out of every credential-bearing job', async () => {
    for (const name of [
      'deploy.yml', 'pr.yml', 'bootstrap-ccel-coordinator.yml',
      'operate-ccel-coordinator.yml', 'stage-ccel-operator-secret.yml',
      'promote-ccel-operator-secret.yml', 'rollback-ccel-operator-secret.yml',
      'ccel-live-preview-canary.yml', 'restore-ccel-live-preview-canary.yml',
    ]) {
      const workflow = parse(await readWorkflow(name)) as Workflow;
      for (const job of Object.values(workflow.jobs)) {
        if (!job.environment) {
          expect(JSON.stringify(job), name).not.toContain('secrets.');
          continue;
        }
        const source = JSON.stringify(job);
        expect(source, name).not.toMatch(/npm ci|npm install|npm run|wrangler-action@/);
        expect(source, name).toContain('/.github/actions/release-toolchain');
        for (const step of job.steps ?? []) {
          if (step.run?.includes('wrangler deploy --config') || step.run?.includes('wrangler versions upload')) {
            expect(step.run, name).toContain('--no-bundle');
          }
          if (step.uses?.startsWith('actions/checkout@')) expect(step.with?.['persist-credentials'], name).toBe(false);
        }
      }
    }
    const action = await readFile(new URL('../../../.github/actions/release-toolchain/action.yml', import.meta.url), 'utf8');
    expect(action).toContain('test ! -e node_modules');
    expect(action).toContain('test ! -L node_modules');
    expect(action).toContain('npm ci --prefix "$toolchain_dir" --ignore-scripts');
    expect(action).toContain('npm rebuild --prefix "$toolchain_dir" better-sqlite3 --ignore-scripts=false');
    expect(action).toContain('package-manager-cache: false');
    expect(action).not.toMatch(/^\s+cache:/m);
    const manifest = JSON.parse(await readFile(new URL('../../../.github/release-toolchain/package.json', import.meta.url), 'utf8'));
    expect(Object.keys(manifest.dependencies).sort()).toEqual([
      '@modelcontextprotocol/client', 'ajv', 'better-sqlite3', 'parse5', 'smol-toml', 'tsx', 'wrangler',
    ]);
    for (const version of Object.values(manifest.dependencies)) expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.scripts).toBeUndefined();
  });

  it('shares named validation suites without dropping data or transport proof', async () => {
    const action = parse(await readFile(new URL('../../../.github/actions/validate/action.yml', import.meta.url), 'utf8')) as { runs: { steps: Step[] } };
    const steps = action.runs.steps;
    const commands = (suite: string) => steps.filter(step => step.if === `inputs.suite == '${suite}'`).map(step => step.run).join('\n');
    const data = commands('data');
    expect(data).toContain('npm run audit:release-corpus-capacity -- --output-database "$RUNNER_TEMP/theologai.db"');
    expect(data).not.toContain('npm run build:db');
    expect(data.match(/npm run d1:seed:export /g)).toHaveLength(2);
    expect(data.match(/npm run d1:seed:verify\n/g)).toHaveLength(2);
    expect(data).toContain('cmp "$RUNNER_TEMP/d1-seed-manifest.json" scripts/d1-seed/seed-manifest.json');
    for (const command of ['d1:seed:verify-workerd', 'd1:seed:verify-import', 'test:d1-readiness-generated-db', 'historical-section-compatibility-evidence.ts']) expect(data).toContain(command);
    const manifest = JSON.parse(await readFile(new URL('../../../package.json', import.meta.url), 'utf8'));
    for (const step of steps) {
      for (const match of (step.run ?? '').matchAll(/npm run ([a-zA-Z0-9:._-]+)/g)) {
        expect(manifest.scripts, match[1]).toHaveProperty(match[1]!);
      }
    }
    expect(commands('core')).toContain('test:coverage');
    expect(commands('core')).toContain('typecheck:worker-runtime');
    expect(commands('worker')).not.toContain('typecheck:worker-runtime');
    for (const command of ['test:worker-runtime', 'test:ccel-coordinator-runtime', 'test:worker-production-runtime', 'test:worker-bundle-ubs']) expect(commands('worker')).toContain(command);
    expect(commands('node')).toContain('npm run test:e2e');
    expect(commands('conformance')).toContain('npm run test:conformance');
  });
});
