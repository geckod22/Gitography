import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, stat, symlink, readdir, link } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readActionInputs } from '../src/action/inputs.ts';
import { resolveWorkspaceOutput } from '../src/action/workspace.ts';
import { runAction } from '../src/action/run.ts';
import { actionErrorMessage, escapeCommandData } from '../src/action/errors.ts';

const now = () => new Date('2026-11-28T12:00:00Z');
const json = data => new Response(JSON.stringify(data));
const values = { INPUT_USERNAME: 'example', INPUT_SCOPE: 'repositories', INPUT_REPOSITORIES: 'example/app', INPUT_SHOW: 'stars,languages,activity' };
const transport = async (url, init) => {
  assert.equal(init.headers.has('authorization'), false);
  const path = new URL(url).pathname;
  if (path.endsWith('/languages')) return json({ TypeScript: 10, Python: 5 });
  if (['commits', 'pulls', 'issues'].some(route => path.endsWith(`/${route}`))) return json([]);
  return json({ full_name: 'example/app', private: false, fork: false, stargazers_count: 3, default_branch: 'main' });
};
async function workspace(t) {
  const root = await mkdtemp(join(tmpdir(), 'gitography-action-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const checkout = join(root, 'checkout');
  await mkdir(checkout);
  const channel = join(root, 'runner-output');
  await writeFile(channel, '');
  return { root, checkout, channel, env: { GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: checkout, GITHUB_OUTPUT: channel, ...values } };
}

test('Action input reading trims runner values, restores blank defaults and separates redacted credentials', () => {
  const inputs = readActionInputs({ INPUT_USERNAME: ' EXAMPLE ', INPUT_SCOPE: ' ', INPUT_SHOW: '', INPUT_THEME: '', INPUT_TITLE: '', INPUT_BG: '', INPUT_REPOSITORIES: '', INPUT_EXCLUDE_REPOS: ' ', INPUT_TOKEN: ' synthetic-token ', INPUT_INCLUDE_PRIVATE: '', INPUT_OUTPUT: ' ' });
  assert.equal(inputs.config.scope, 'profile');
  assert.equal(inputs.config.username, 'example');
  assert.equal(inputs.config.title, 'GitHub profile');
  assert.equal(inputs.config.colors.bg, '0d1117');
  assert.deepEqual(inputs.config.show, ['stars', 'commits', 'prs', 'issues']);
  assert.equal(inputs.output, 'assets/gitography.svg');
  assert.equal(inputs.includePrivate, false);
  assert.equal(String(inputs.credential), '[redacted GitHub credential]');
  assert.ok(!JSON.stringify(inputs).includes('synthetic-token'));
});

test('Action inputs reject missing login, nonblank scope conflicts and invalid boolean values', () => {
  assert.throws(() => readActionInputs({}), /login/);
  assert.throws(() => readActionInputs({ INPUT_USERNAME: 'example', INPUT_REPOSITORIES: 'example/app' }), /scope/);
  for (const value of ['True', '1', 'yes']) assert.throws(() => readActionInputs({ ...values, INPUT_INCLUDE_PRIVATE: value }), /true or false/);
  assert.equal(readActionInputs({ ...values, INPUT_INCLUDE_PRIVATE: ' true ' }).includePrivate, true);
  assert.equal(readActionInputs({ ...values, GITOGRAPHY_TOKEN: 'not-an-action-input' }).credential, null);
});

test('workspace output rejects traversal, absolute paths and invalid terminal components portably', async t => {
  const { checkout } = await workspace(t);
  for (const output of ['../escape.svg', 'assets/../../escape.svg', '..\\escape.svg', '/outside.svg', 'C:\\outside.svg', 'C:relative.svg', '\\\\server\\share\\file.svg', 'folder/.', 'folder/', 'card\n.svg']) {
    await assert.rejects(resolveWorkspaceOutput(checkout, output));
  }
  const resolved = await resolveWorkspaceOutput(checkout, 'assets\\cards\\output.svg');
  assert.equal(resolved.outputPath, 'assets/cards/output.svg');
  await assert.rejects(resolveWorkspaceOutput(undefined, 'card.svg'), /GITHUB_WORKSPACE/);
});

test('workspace output refuses parent and destination links and leaves external contents unchanged', async t => {
  const { root, checkout } = await workspace(t);
  const outside = join(root, 'outside');
  await mkdir(outside);
  await writeFile(join(outside, 'card.svg'), 'external data');
  await symlink(outside, join(checkout, 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(resolveWorkspaceOutput(checkout, 'linked/card.svg'), /symbolic links/);
  await assert.rejects(resolveWorkspaceOutput(checkout, 'linked'), /symbolic links/);
  assert.equal(await readFile(join(outside, 'card.svg'), 'utf8'), 'external data');
});

test('public repository adapter generates a composition and publishes both outputs after success', async t => {
  const { env, checkout, channel } = await workspace(t);
  const commands = [];
  const result = await runAction({ ...env, INPUT_LANGUAGE_LAYOUT: 'donut', INPUT_LANGUAGE_MOTION: 'fill', INPUT_TOKEN: 'synthetic-unused-token' }, { now, transport, command: value => commands.push(value) });
  assert.deepEqual(result, { outputPath: 'assets/gitography.svg', changed: true });
  const svg = await readFile(join(checkout, 'assets/gitography.svg'), 'utf8');
  assert.match(svg, /Repository languages/);
  assert.match(svg, /fill-rule="evenodd"/);
  assert.match(svg, /language-fill-reveal/);
  assert.match(svg, /Activity calendar/);
  assert.ok(!svg.includes('synthetic-unused-token'));
  assert.equal(await readFile(channel, 'utf8'), 'output_path=assets/gitography.svg\nchanged=true\n');
  assert.deepEqual(commands, ['::add-mask::synthetic-unused-token\n']);
  assert.deepEqual(await readdir(join(checkout, 'assets')), ['gitography.svg']);
});

test('identical bytes return changed=false without replacing the output inode', async t => {
  const { env, checkout, channel } = await workspace(t);
  const target = join(checkout, 'assets/gitography.svg');
  await runAction(env, { now, transport });
  const before = await stat(target);
  await writeFile(channel, '');
  const result = await runAction(env, { now, transport });
  const after = await stat(target);
  assert.equal(result.changed, false);
  assert.equal(after.ino, before.ino);
  assert.equal(after.mtimeMs, before.mtimeMs);
  assert.match(await readFile(channel, 'utf8'), /changed=false/);
});

test('public metadata-only profile cards ignore credentials and need no profile authorization', async t => {
  const { env } = await workspace(t);
  const result = await runAction({ ...env, INPUT_SCOPE: 'profile', INPUT_REPOSITORIES: '', INPUT_SHOW: 'stars', INPUT_TOKEN: 'synthetic-unused-token' }, {
    now, command: () => {}, transport: async (url, init) => {
      assert.equal(init.headers.has('authorization'), false);
      assert.ok(!url.endsWith('/graphql'));
      return json([{ full_name: 'example/app', owner: { login: 'example' }, private: false, stargazers_count: 2 }]);
    },
  });
  assert.equal(result.changed, true);
});

test('private and profile collection without credentials fail before requests, files or success outputs', async t => {
  const { env, checkout, channel } = await workspace(t);
  let calls = 0;
  for (const overrides of [{ INPUT_INCLUDE_PRIVATE: 'true' }, { INPUT_SCOPE: 'profile', INPUT_REPOSITORIES: '', INPUT_SHOW: 'commits' }]) {
    await assert.rejects(runAction({ ...env, ...overrides }, { transport: async () => { calls++; throw new Error('Unexpected request.'); } }), /requires/);
  }
  assert.equal(calls, 0);
  assert.deepEqual(await readdir(checkout), []);
  assert.equal(await readFile(channel, 'utf8'), '');
});

test('collection failure preserves previous SVG, hides upstream text and publishes no outputs', async t => {
  const { env, checkout, channel } = await workspace(t);
  const target = join(checkout, 'assets/gitography.svg');
  await mkdir(join(checkout, 'assets'));
  await writeFile(target, 'previous valid SVG');
  await assert.rejects(runAction(env, { now, transport: async () => { throw new Error('raw upstream synthetic-secret'); } }), error => {
    assert.equal(actionErrorMessage(error).includes('synthetic-secret'), false);
    assert.match(error.message, /collection failed/);
    return true;
  });
  assert.equal(await readFile(target, 'utf8'), 'previous valid SVG');
  assert.equal(await readFile(channel, 'utf8'), '');
});

test('a parent changed to an external link during collection cannot redirect output creation', async t => {
  const { env, root, checkout, channel } = await workspace(t);
  const outside = join(root, 'outside');
  await mkdir(outside);
  await assert.rejects(runAction({ ...env, INPUT_SHOW: 'stars' }, { now, transport: async (url, init) => {
    await symlink(outside, join(checkout, 'assets'), process.platform === 'win32' ? 'junction' : 'dir');
    return transport(url, init);
  } }), /symbolic links/);
  assert.deepEqual(await readdir(outside), []);
  assert.equal(await readFile(channel, 'utf8'), '');
});

test('runner context and output channel are validated before any collection', async t => {
  const { env, root, checkout, channel } = await workspace(t);
  let calls = 0;
  const options = { transport: async () => { calls++; throw new Error(); } };
  await assert.rejects(runAction({ ...env, GITHUB_ACTIONS: 'false' }, options), /runner/);
  await assert.rejects(runAction({ ...env, GITHUB_OUTPUT: '' }, options), /GITHUB_OUTPUT/);
  await assert.rejects(runAction({ ...env, GITHUB_OUTPUT: join(root, 'missing') }, options), /command file/);
  await assert.rejects(runAction({ ...env, GITHUB_OUTPUT: channel, INPUT_OUTPUT: '../runner-output' }, options), /relative file path/);
  await assert.rejects(runAction({ ...env, GITHUB_OUTPUT: join(checkout, 'card.svg'), INPUT_OUTPUT: 'card.svg' }, options), /separate existing/);
  const alias = join(root, 'checkout-alias');
  await symlink(checkout, alias, 'junction');
  await assert.rejects(runAction({ ...env, GITHUB_OUTPUT: join(alias, 'card.svg'), INPUT_OUTPUT: 'card.svg' }, options), /separate existing/);
  assert.equal(calls, 0);
});

test('credential-like title and output values are rejected before being published', async t => {
  const { env, checkout, channel } = await workspace(t);
  const options = { now, transport, command: () => {} };
  await assert.rejects(runAction({ ...env, INPUT_TOKEN: 'synthetic-token', INPUT_TITLE: 'synthetic-token' }, options), /must not contain credentials/);
  await assert.rejects(runAction({ ...env, INPUT_TOKEN: 'opaque&token', INPUT_TITLE: 'opaque&token' }, options), /must not contain credentials/);
  await assert.rejects(runAction({ ...env, INPUT_TOKEN: 'synthetic-token', INPUT_OUTPUT: 'synthetic-token.svg' }, options), /must not contain credentials/);
  assert.deepEqual(await readdir(checkout), []);
  assert.equal(await readFile(channel, 'utf8'), '');
});

test('a runner command file hard-linked to an artifact is rejected before either file can change', async t => {
  const { env, checkout, channel } = await workspace(t);
  await link(channel, join(checkout, 'alias.svg'));
  let calls = 0;
  await assert.rejects(runAction({ ...env, INPUT_OUTPUT: 'alias.svg' }, { transport: async () => { calls++; throw new Error(); } }), /command file is unavailable/);
  assert.equal(calls, 0);
  assert.equal(await readFile(channel, 'utf8'), '');
  assert.equal(await readFile(join(checkout, 'alias.svg'), 'utf8'), '');
});

test('runner command escaping and error reporting cannot expose raw exceptions or inject commands', () => {
  assert.equal(escapeCommandData('a%\r\n::error::bad'), 'a%25%0D%0A::error::bad');
  assert.equal(actionErrorMessage(new Error('synthetic-secret')), 'Gitography Action failed. No success outputs were confirmed.');
});
