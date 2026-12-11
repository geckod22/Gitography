import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { actionBundleMatches, actionBundlePath, createActionBundle } from '../scripts/action-bundle.mjs';

async function temporary(t) {
  const root = await mkdtemp(join(tmpdir(), 'gitography-distribution-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('metadata entry is a reproducible LF bundle and checking it never rewrites it', async () => {
  const metadata = parse(await readFile(new URL('../action.yml', import.meta.url), 'utf8'));
  assert.equal(metadata.runs.main, 'action/index.cjs');
  const before = await stat(actionBundlePath);
  const current = await readFile(actionBundlePath);
  const expected = await createActionBundle();
  assert.ok(current.equals(expected));
  assert.equal(await actionBundleMatches(), true);
  assert.equal((await stat(actionBundlePath)).mtimeMs, before.mtimeMs);
  assert.ok(!current.includes(Buffer.from('\r\n')));
  assert.ok(!current.includes(Buffer.from('sourceMappingURL=')));
});

test('missing and modified bundle bytes are detected without repair or mutation', async t => {
  const root = await temporary(t);
  const file = join(root, 'bundle.cjs');
  assert.equal(await actionBundleMatches(file), false);
  const contents = await createActionBundle();
  await writeFile(file, contents);
  assert.equal(await actionBundleMatches(file), true);
  const stale = Buffer.concat([contents, Buffer.from('\n// stale content\n')]);
  await writeFile(file, stale);
  assert.equal(await actionBundleMatches(file), false);
  assert.ok((await readFile(file)).equals(stale));
});

for (const privateMode of [false, true]) {
  test(`copied CJS bundle generates a ${privateMode ? 'private' : 'public'} card without sources or installed dependencies`, async t => {
    const root = await temporary(t);
    const app = join(root, 'action-copy');
    const checkout = join(root, 'checkout');
    await mkdir(app);
    await mkdir(checkout);
    await copyFile(actionBundlePath, join(app, 'index.cjs'));
    // A caller using ESM must not alter the explicit CommonJS entry's behavior.
    await writeFile(join(app, 'package.json'), '{"type":"module"}');
    const channel = join(root, 'outputs');
    await writeFile(channel, '');
    const mock = join(root, 'offline-github.mjs');
    await writeFile(mock, `globalThis.fetch = async (url, init) => {
      const path = new URL(url).pathname;
      if (path === '/user') return new Response('{"login":"example"}', {headers:{'x-oauth-scopes': process.env.INPUT_INCLUDE_PRIVATE === 'true' ? 'read:user' : ''}});
      if (path === '/graphql') {
        if (init.headers.get('authorization') !== 'Bearer ghp_fixture') throw new Error('Missing fixture credential.');
        const {variables}=JSON.parse(init.body);
        const days=Array.from({length:365},(_,i)=>({date:new Date(Date.parse(variables.from)+i*86400000).toISOString().slice(0,10),contributionCount:i===364?4:0}));
        return new Response(JSON.stringify({data:{user:{contributionsCollection:{startedAt:variables.from,endedAt:variables.to,totalCommitContributions:4,totalPullRequestContributions:0,totalIssueContributions:0,totalPullRequestReviewContributions:3,contributionCalendar:{totalContributions:4,weeks:[{contributionDays:days}]}}}}}));
      }
      if(path.endsWith('/languages')) return new Response('{"TypeScript":100}');
      if(path.startsWith('/users/')) return new Response('[{"full_name":"example/app","owner":{"login":"example"},"private":false,"fork":false,"stargazers_count":2}]');
      throw new Error('Unexpected fixture route.');
    };`);
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('INPUT_')));
    Object.assign(env, { NODE_PATH: '', NODE_OPTIONS: '', GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: checkout, GITHUB_OUTPUT: channel,
      INPUT_USERNAME: 'example', INPUT_SCOPE: 'profile', INPUT_TOKEN: 'ghp_fixture', INPUT_INCLUDE_PRIVATE: String(privateMode),
      INPUT_SHOW: privateMode ? 'commits,reviews,activity' : 'stars,commits,prs,reviews,issues,languages,activity', INPUT_OUTPUT: 'cards/card.svg',
    });
    const result = spawnSync(process.execPath, ['--import', pathToFileURL(mock).href, join(app, 'index.cjs')], { cwd: checkout, env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const svg = await readFile(join(checkout, 'cards/card.svg'), 'utf8');
    assert.match(svg, /Activity calendar/);
    assert.match(svg, /PRs reviewed: 3/);
    assert.equal(svg.includes('Private data enabled'), privateMode);
    assert.ok(!svg.includes('ghp_fixture'));
    assert.equal(await readFile(channel, 'utf8'), 'output_path=cards/card.svg\nchanged=true\n');
    assert.deepEqual((await readdir(app)).sort(), ['index.cjs', 'package.json']);
  });
}
