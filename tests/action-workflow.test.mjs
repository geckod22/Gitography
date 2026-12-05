import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';

const verifier = fileURLToPath(new URL('../scripts/verify-action-workflow.mjs', import.meta.url));

test('manual validation workflow isolates private cases, contains no build/install/push, and checks expected failures', async () => {
  const doc = parseDocument(await readFile(new URL('../.github/workflows/action-validation.yml', import.meta.url), 'utf8'));
  assert.deepEqual(doc.errors, []);
  const workflow = doc.toJS();
  assert.deepEqual(Object.keys(workflow.on), ['workflow_dispatch']);
  assert.equal(workflow.on.workflow_dispatch.inputs.run_private_tests.default, false);
  assert.equal(workflow.on.workflow_dispatch.inputs.run_profile_tests.default, false);
  const job = workflow.jobs.validate;
  assert.deepEqual(job.permissions, { contents: 'read', issues: 'read', 'pull-requests': 'read' });
  const actionSteps = job.steps.filter(step => step.uses === './');
  assert.equal(actionSteps.length, 7);
  for (const id of ['outside', 'selection', 'denied']) assert.equal(actionSteps.find(step => step.id === id)['continue-on-error'], true);
  assert.equal(actionSteps.find(step => step.id === 'private_profile').if, 'inputs.run_profile_tests && inputs.run_private_tests');
  const commands = job.steps.map(step => step.run ?? '').join('\n');
  assert.ok(!/npm|git push|git commit|\$\{\{/.test(commands));
  assert.ok(job.steps.some(step => step.env?.DENIED_OUTCOME === '${{ steps.denied.outcome }}'));
  const upload = job.steps.find(step => step.uses?.startsWith('actions/upload-artifact@'));
  assert.equal(upload.with.path, 'artifacts/validation/*.svg');
  assert.equal(upload.with['retention-days'], 1);
});

test('publication template stages only the SVG, uses a separate data secret, and commits only changes', async () => {
  const doc = parseDocument(await readFile(new URL('../docs/development/workflows/update-cards.yml', import.meta.url), 'utf8'));
  assert.deepEqual(doc.errors, []);
  const workflow = doc.toJS();
  assert.equal(workflow.on.schedule[0].cron, '17 4 * * *');
  assert.equal(workflow.permissions.contents, 'write');
  const steps = workflow.jobs.generate.steps;
  assert.equal(steps.find(step => step.id === 'card').with.token, '${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}');
  const publish = steps.find(step => step.run);
  assert.equal(publish.if, "steps.card.outputs.changed == 'true'");
  assert.match(publish.run, /git add -- "\$CARD_PATH"/);
  assert.match(publish.run, /git diff --cached --quiet/);
  assert.ok(!publish.run.includes('${{') && !publish.run.includes('--force'));
});

test('validation preflight rejects missing requested secrets without printing them', () => {
  const result = spawnSync(process.execPath, [verifier, 'preflight'], { encoding: 'utf8', env: { ...process.env, RUN_PROFILES: 'true', RUN_PRIVATE: 'false', PUBLIC_PROFILE_TOKEN: '' } });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /GITOGRAPHY_PUBLIC_CLASSIC_TOKEN/);
  const privateResult = spawnSync(process.execPath, [verifier, 'preflight'], { encoding: 'utf8', env: { ...process.env, RUN_PROFILES: 'true', RUN_PRIVATE: 'true', REPOSITORY_PRIVATE: 'true', PUBLIC_PROFILE_TOKEN: 'synthetic-secret', PRIVATE_PROFILE_TOKEN: '' } });
  assert.equal(privateResult.status, 1);
  assert.ok(!privateResult.stderr.includes('synthetic-secret'));
});

test('real-run verifier rejects lost baselines, unexpected successes, and output leaks', async t => {
  const root = await mkdtemp(join(tmpdir(), 'gitography-workflow-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const checkout = join(root, 'checkout');
  await mkdir(join(checkout, 'artifacts/validation'), { recursive: true });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><title>Activity calendar</title></svg>';
  const target = join(checkout, 'artifacts/validation/public.svg');
  await writeFile(target, svg);
  const env = { ...process.env, GITHUB_WORKSPACE: checkout, RUNNER_TEMP: root, GITHUB_RUN_ID: '123',
    GITHUB_STEP_SUMMARY: join(root, 'summary'), RUN_PROFILES: 'false', RUN_PRIVATE: 'false',
    PUBLIC_PATH: 'artifacts/validation/public.svg', PUBLIC_CHANGED: 'true',
    OUTSIDE_OUTCOME: 'failure', OUTSIDE_PATH: '', OUTSIDE_CHANGED: '',
    SELECTION_OUTCOME: 'failure', SELECTION_PATH: '', SELECTION_CHANGED: '',
    DENIED_OUTCOME: 'failure', DENIED_PATH: '', DENIED_CHANGED: '',
  };
  execFileSync(process.execPath, [verifier, 'snapshot'], { env });
  execFileSync(process.execPath, [verifier, 'verify'], { env });
  assert.match(await readFile(env.GITHUB_STEP_SUMMARY, 'utf8'), /Private tests: not requested/);
  for (const overrides of [{ DENIED_OUTCOME: 'success' }, { DENIED_PATH: 'unexpected.svg' }]) assert.equal(spawnSync(process.execPath, [verifier, 'verify'], { env: { ...env, ...overrides } }).status, 1);
  await writeFile(target, svg + 'changed');
  assert.equal(spawnSync(process.execPath, [verifier, 'verify'], { env }).status, 1);
});
