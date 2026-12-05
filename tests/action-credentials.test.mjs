import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizeConfiguration } from '../src/core/config.ts';
import { createActivityPeriod } from '../src/core/results.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectActionCard } from '../src/action/data.ts';
import { runAction } from '../src/action/run.ts';

const now = () => new Date('2026-11-29T12:00:00Z');
const json = (value, headers = {}, status = 200) => new Response(JSON.stringify(value), { headers, status });
const profile = show => normalizeConfiguration({ username: 'example', show });
const selected = show => normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/hidden-project,example/excluded', exclude_repos: 'example/excluded', show });
function contributions(body) {
  const { variables } = JSON.parse(body);
  const period = createActivityPeriod(new Date(variables.to));
  const days = period.dates.map((date, index) => ({ date, contributionCount: index === 364 ? 8 : 0 }));
  return { data: { user: { contributionsCollection: { startedAt: variables.from, endedAt: variables.to,
    totalCommitContributions: 5, totalPullRequestContributions: 1, totalIssueContributions: 1,
    contributionCalendar: { totalContributions: 8, weeks: [{ contributionDays: days }] },
  } } } };
}
const privateRepo = { full_name: 'example/hidden-project', private: true, default_branch: 'main', fork: false, stargazers_count: 4, owner: { login: 'example' } };
function privateTransport(url, init) {
  assert.equal(init.headers.get('authorization'), 'Bearer github_pat_synthetic');
  assert.ok(!url.includes('excluded'));
  const path = new URL(url).pathname;
  if (path.endsWith('/languages')) return json({ TypeScript: 10, Python: 5 });
  if (path.endsWith('/commits')) return json([{ sha: 'hidden-sha', author: { login: 'example' }, commit: { message: 'private-commit-message', committer: { date: '2026-11-29T01:00:00Z' } } }]);
  if (path.endsWith('/pulls')) return json([{ number: 1, user: { login: 'example' }, title: 'private-pr-title', created_at: '2026-11-29T01:00:00Z' }]);
  if (path.endsWith('/issues')) return json([{ number: 1, user: { login: 'example' }, pull_request: {}, created_at: '2026-11-29T01:00:00Z' }, { number: 2, user: { login: 'example' }, title: 'private-issue-title', created_at: '2026-11-29T02:00:00Z' }]);
  return json(privateRepo);
}

test('public profile activity is authorized by authenticated classic scopes, never by an input assertion', async () => {
  for (const scopes of ['', 'public_repo']) {
    const snapshot = await collectActionCard(profile('commits,activity'), { includePrivate: false, token: 'ghp_synthetic', now, transport: async (url, init) => {
      assert.equal(init.headers.get('authorization'), 'Bearer ghp_synthetic');
      if (url.endsWith('/user')) return json({ login: 'another-viewer' }, { 'x-oauth-scopes': scopes });
      assert.equal(url, 'https://api.github.com/graphql');
      return json(contributions(init.body));
    } });
    assert.equal(snapshot.visibility, 'public');
    assert.equal(snapshot.metrics.commits.value, 5);
    assert.equal(snapshot.metrics.activity.value.total, 8);
  }
});

test('missing scopes, private scopes, unknown token families and invalid credentials never reach public GraphQL', async () => {
  for (const [token, scope, status] of [
    ['github_pat_synthetic', undefined, 200], ['ghs_synthetic', '', 200], ['ghp_synthetic', undefined, 200],
    ['ghp_synthetic', 'read:user', 200], ['ghp_synthetic', 'repo', 200], ['ghp_synthetic', 'read:org', 200], ['ghp_invalid', '', 401],
  ]) {
    await assert.rejects(collectActionCard(profile('commits'), { includePrivate: false, token, now, transport: async url => {
      assert.ok(!url.endsWith('/graphql'));
      return json({ login: 'example' }, scope === undefined ? {} : { 'x-oauth-scopes': scope }, status);
    } }));
  }
});

test('read:user verifies own private profile aggregates and does not add repository events to the calendar', async () => {
  const snapshot = await collectActionCard(profile('commits,prs,issues,activity'), { includePrivate: true, token: 'ghp_profile', now, transport: async (url, init) => {
    if (url.endsWith('/user')) return json({ login: 'example' }, { 'x-oauth-scopes': 'read:user' });
    assert.equal(url, 'https://api.github.com/graphql');
    return json(contributions(init.body));
  } });
  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.visibility, 'private-authorized');
  assert.equal(snapshot.cache, 'isolated-personal');
  assert.equal(snapshot.metrics.activity.value.total, 8);
  assert.equal(snapshot.metrics.commits.value, 5);
  assert.match(renderCard(profile('commits,prs,issues,activity'), snapshot), /Private data enabled/);
});

test('private profile rejects other users and refuses read:user as owned repository coverage', async () => {
  for (const [show, login, scope] of [
    ['commits', 'someone-else', 'read:user'], ['commits', 'example', 'repo'],
    ['stars,commits', 'example', 'read:user'], ['stars,commits', 'example', 'repo'],
  ]) {
    let calls = 0;
    await assert.rejects(collectActionCard(profile(show), { includePrivate: true, token: 'ghp_profile', now, transport: async url => {
      calls++;
      assert.ok(url.endsWith('/user'));
      return json({ login }, { 'x-oauth-scopes': scope });
    } }));
    assert.equal(calls, 1);
  }
});

test('private owned metadata requires full classic repo coverage and traverses all owned pages with filters preserved', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'stars,languages', exclude_languages: 'Python' });
  const snapshot = await collectActionCard(config, { includePrivate: true, token: 'ghp_owned', now, transport: async (url, init) => {
    assert.equal(init.headers.get('authorization'), 'Bearer ghp_owned');
    const parsed = new URL(url);
    if (parsed.pathname === '/user') return json({ login: 'example' }, { 'x-oauth-scopes': 'repo' });
    if (parsed.pathname === '/user/repos') {
      assert.equal(parsed.searchParams.get('affiliation'), 'owner');
      assert.equal(parsed.searchParams.get('visibility'), 'all');
      const second = parsed.searchParams.get('page') === '2';
      return json(second ? [{ ...privateRepo, full_name: 'example/fork', fork: true, stargazers_count: 1 }] : [privateRepo], second ? {} : { link: '<https://api.github.com/user/repos?page=2&visibility=private>; rel="next"' });
    }
    assert.ok(!parsed.pathname.includes('/fork/'));
    return json({ TypeScript: 10, Python: 5 });
  } });
  assert.equal(snapshot.metrics.stars.value, 5);
  assert.deepEqual(snapshot.metrics.languages.value, [{ name: 'TypeScript', bytes: 10 }]);
  const svg = renderCard(config, snapshot);
  assert.match(svg, /Private data enabled/);
  assert.ok(!svg.includes('hidden-project'));
});

test('private repository collection verifies requested endpoint access and outputs only aggregate metrics', async () => {
  const config = selected('stars,commits,prs,issues,languages,activity');
  const snapshot = await collectActionCard(config, { includePrivate: true, token: 'github_pat_synthetic', now, transport: privateTransport });
  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.visibility, 'private-authorized');
  assert.equal(snapshot.cache, 'isolated-personal');
  assert.equal(snapshot.metrics.commits.value, 1);
  assert.equal(snapshot.metrics.prs.value, 1);
  assert.equal(snapshot.metrics.issues.value, 1);
  assert.equal(snapshot.metrics.activity.value.total, 3);
  const serialized = JSON.stringify(snapshot) + renderCard(config, snapshot);
  for (const secret of ['hidden-project', 'hidden-sha', 'private-commit-message', 'private-pr-title', 'private-issue-title', 'github_pat_synthetic']) assert.ok(!serialized.includes(secret));
});

test('commit-only private collection does not require permissions for unrequested PRs and issues', async () => {
  const calls = [];
  const snapshot = await collectActionCard(selected('commits'), { includePrivate: true, token: 'github_pat_synthetic', now, transport: async (url, init) => {
    calls.push(new URL(url).pathname);
    assert.ok(!url.includes('/pulls') && !url.includes('/issues'));
    return privateTransport(url, init);
  } });
  assert.equal(snapshot.metrics.commits.value, 1);
  assert.equal(snapshot.metrics.prs.status, 'unavailable');
  assert.equal(snapshot.metrics.activity.status, 'unavailable');
  assert.equal(calls.length, 3);
});

test('incomplete private pagination, duplicate owned records and GraphQL partial errors cannot become complete data', async () => {
  await assert.rejects(collectActionCard(selected('commits'), { includePrivate: true, token: 'github_pat_synthetic', now, transport: async (url, init) => {
    const parsed = new URL(url);
    if (parsed.pathname.endsWith('/commits')) return json([], { link: `<https://api.github.com/repos/example/hidden-project/commits?page=${Number(parsed.searchParams.get('page')) + 1}>; rel="next"` });
    return privateTransport(url, init);
  } }), /incomplete/);
  await assert.rejects(collectActionCard(profile('stars'), { includePrivate: true, token: 'ghp_owned', now, transport: async url => url.endsWith('/user') ? json({ login: 'example' }, { 'x-oauth-scopes': 'repo' }) : json([privateRepo, privateRepo]) }), /Duplicate/);
  await assert.rejects(collectActionCard(profile('commits'), { includePrivate: true, token: 'ghp_profile', now, transport: async url => url.endsWith('/user') ? json({ login: 'example' }, { 'x-oauth-scopes': 'read:user' }) : json({ errors: [{ message: 'hidden upstream details' }], data: {} }) }), /partial data/);
});

test('private opt-in never falls back to anonymous collection or an absent credential', async () => {
  await assert.rejects(collectActionCard(selected('stars'), { includePrivate: true, token: '', now, transport: () => { throw new Error('Unexpected request.'); } }), /explicit credential/);
  const config = selected('stars');
  await assert.rejects(collectActionCard(config, { includePrivate: false, token: 'github_pat_synthetic', now, transport: async (_url, init) => {
    assert.equal(init.headers.has('authorization'), false);
    return json(privateRepo);
  } }), /visibility/);
});

test('missing private endpoint permissions preserve the Action artifact and emit no success outputs', async t => {
  const root = await mkdtemp(join(tmpdir(), 'gitography-private-action-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const checkout = join(root, 'checkout');
  await mkdir(checkout);
  const target = join(checkout, 'card.svg');
  const channel = join(root, 'outputs');
  await writeFile(target, 'previous valid SVG');
  await writeFile(channel, '');
  await assert.rejects(runAction({ GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: checkout, GITHUB_OUTPUT: channel,
    INPUT_USERNAME: 'example', INPUT_SCOPE: 'repositories', INPUT_REPOSITORIES: 'example/hidden-project', INPUT_INCLUDE_PRIVATE: 'true', INPUT_TOKEN: 'github_pat_synthetic', INPUT_OUTPUT: 'card.svg',
  }, { now, command: () => {}, transport: async (url, init) => url.includes('/issues?') ? json({ message: 'hidden issue title' }, {}, 403) : privateTransport(url, init) }), /incomplete/);
  assert.equal(await readFile(target, 'utf8'), 'previous valid SVG');
  assert.equal(await readFile(channel, 'utf8'), '');
});
