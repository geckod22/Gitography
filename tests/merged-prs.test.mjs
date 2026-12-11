import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { normalizeConfiguration } from '../src/core/config.ts';
import { createActivityPeriod, createDataSnapshot } from '../src/core/results.ts';
import { collectMergedPullRequests } from '../src/core/merged-prs.ts';
import { collectCard } from '../src/core/card-data.ts';
import { collectActionCard } from '../src/action/data.ts';
import { runAction } from '../src/action/run.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectionAccessPolicy } from '../src/core/access.ts';

const now = () => new Date('2026-12-11T12:00:00Z');
const period = createActivityPeriod(now());
const json = (value, headers = {}) => new Response(JSON.stringify(value), { headers });
const configFor = (extra = {}) => normalizeConfiguration({ username: 'example', show: 'merged_prs', ...extra });
const repo = (name = 'example/app', privateMode = false) => ({ full_name: name, private: privateMode });
const pull = (number, extra = {}) => ({ number, state: 'closed', url: `https://api.github.com/repos/example/app/pulls/${number}`, base: { repo: repo() }, user: { login: 'example' }, created_at: '2024-01-01T00:00:00Z', updated_at: '2026-12-11T11:00:00Z', merged_at: '2026-12-10T12:00:00Z', ...extra });
const node = (number, extra = {}) => ({ id: `PR_${number}`, number, author: { login: 'example' }, createdAt: '2024-01-01T00:00:00Z', updatedAt: '2026-12-11T11:00:00Z', mergedAt: '2026-12-10T12:00:00Z', repository: { nameWithOwner: 'example/app', isPrivate: false }, ...extra });
const graph = (nodes, extra = {}) => ({ data: { user: { login: 'example', pullRequests: { nodes, totalCount: nodes.length, pageInfo: { hasNextPage: false, endCursor: null }, ...extra } } } });

test('merged PRs count merge date, not opening date, author of merge or target branch', async () => {
  const config = configFor({ scope: 'repositories', repositories: 'example/app' });
  const records = [pull(1), pull(2, { merged_at: null }), pull(3, { user: { login: 'someone-else' } }), pull(4, { merged_at: '2025-01-01T00:00:00Z' }), pull(5, { merged_at: '2026-12-11T12:00:01Z', updated_at: '2026-12-11T12:00:01Z' }), pull(6, { merged_at: period.from }), pull(7, { merged_at: period.to, updated_at: period.to, merged_by: { login: 'other' }, base: { repo: repo(), ref: 'release' } })];
  records.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  const calls = [];
  const snapshot = await collectCard(config, { now, token: 'unused-private-secret', transport: async (url, init) => {
    calls.push(url);
    assert.equal(init.headers.has('authorization'), false);
    if (url.includes('/pulls?')) {
      assert.equal(new URL(url).searchParams.get('sort'), 'updated');
      return json(records);
    }
    assert.equal(url, 'https://api.github.com/repos/example/app');
    return json(repo());
  } });
  assert.equal(snapshot.metrics.merged_prs.value, 3);
  assert.equal(snapshot.metrics.prs.status, 'unavailable');
  assert.equal(snapshot.metrics.activity.status, 'unavailable');
  assert.equal(calls.length, 2);
  assert.match(renderCard(config, snapshot), /Merged PRs: 3/);
});

test('selected repository exclusions apply before every request and private access needs PR permission', async () => {
  const config = configFor({ scope: 'repositories', repositories: 'example/app,example/excluded', exclude_repos: 'example/excluded' });
  let requests = 0;
  const transport = async (url, init) => {
    requests++;
    assert.ok(!url.includes('excluded'));
    assert.equal(init.headers.get('authorization'), 'Bearer github_pat_fixture');
    return url.includes('/pulls?') ? json([pull(1, { base: { repo: repo('example/app', true) } })]) : json(repo('example/app', true));
  };
  const snapshot = await collectActionCard(config, { includePrivate: true, token: 'github_pat_fixture', now, transport });
  assert.equal(snapshot.metrics.merged_prs.value, 1);
  assert.equal(snapshot.visibility, 'private-authorized');
  assert.match(renderCard(config, snapshot), /Private data enabled/);
  assert.ok(requests >= 2);
  await assert.rejects(collectActionCard(config, { includePrivate: true, token: 'github_pat_fixture', now, transport: async url => url.includes('/pulls?') ? new Response('{}', { status: 403 }) : json(repo('example/app', true)) }));
  await assert.rejects(collectMergedPullRequests(config, period, { username: 'example', includePrivate: false, transport: async () => json(repo('example/app', true)) }), /visibility/);
});

test('merge events do not enter the opening counter, calendar or streak source', async () => {
  const config = configFor({ scope: 'repositories', repositories: 'example/app', show: 'prs,merged_prs,activity,streaks' });
  const snapshot = await collectCard(config, { now, transport: async url => {
    const target = new URL(url);
    if (target.pathname.endsWith('/pulls')) return json(target.searchParams.get('state') === 'closed' ? [pull(1)] : [pull(2, { created_at: '2026-12-11T01:00:00Z', merged_at: null })]);
    if (target.pathname.endsWith('/commits') || target.pathname.endsWith('/issues')) return json([]);
    return json({ ...repo(), default_branch: 'main' });
  } });
  assert.equal(snapshot.metrics.prs.value, 1);
  assert.equal(snapshot.metrics.merged_prs.value, 1);
  assert.equal(snapshot.metrics.activity.value.total, 1);
  assert.equal(snapshot.metrics.activity.value.days.find(day => day.date === '2026-12-10').count, 0);
  assert.equal(snapshot.metrics.activity.value.days.find(day => day.date === '2026-12-11').count, 1);
});

test('complete empty collections produce a genuine zero in both scopes', async () => {
  for (const scope of ['profile', 'repositories']) {
    const config = configFor({ scope, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectCard(config, { now, ...(scope === 'profile' ? { token: 'public', publicOnlyConfirmed: true } : {}), transport: async url => url.endsWith('/graphql') ? json(graph([])) : url.includes('/pulls?') ? json([]) : json(repo()) });
    assert.equal(snapshot.status, 'complete');
    assert.equal(snapshot.metrics.merged_prs.value, 0);
    assert.match(renderCard(config, snapshot), /Merged PRs: 0/);
  }
});

test('profile merged PRs use the authored MERGED connection and pagination without Search', async () => {
  const config = configFor();
  const calls = [];
  const total = await collectMergedPullRequests(config, period, { username: 'example', includePrivate: false, token: 'public-token', transport: async (url, init) => {
    assert.equal(url, 'https://api.github.com/graphql');
    assert.equal(init.headers.get('authorization'), 'Bearer public-token');
    const body = JSON.parse(init.body);
    assert.match(body.query, /states: MERGED/);
    assert.match(body.query, /field: UPDATED_AT/);
    calls.push(body.variables.after);
    return json(body.variables.after === null ? graph([node(1)], { totalCount: 2, pageInfo: { hasNextPage: true, endCursor: 'cursor-1' } }) : graph([node(2)], { totalCount: 2 }));
  } });
  assert.equal(total, 2);
  assert.deepEqual(calls, [null, 'cursor-1']);
});

test('old updated dates establish coverage but page caps do not fabricate complete totals', async () => {
  const config = configFor();
  const total = await collectMergedPullRequests(config, period, { username: 'example', includePrivate: false, token: 'public', maxPages: 1, transport: async () => json(graph([node(1, { updatedAt: '2024-01-02T00:00:00Z', mergedAt: '2024-01-02T00:00:00Z' })], { totalCount: 2, pageInfo: { hasNextPage: true, endCursor: 'old' } })) });
  assert.equal(total, 0);
  await assert.rejects(collectMergedPullRequests(config, period, { username: 'example', includePrivate: false, token: 'public', maxPages: 1, transport: async () => json(graph([node(1)], { totalCount: 2, pageInfo: { hasNextPage: true, endCursor: 'more' } })) }), /page cap/);
  const repository = configFor({ scope: 'repositories', repositories: 'example/app' });
  await assert.rejects(collectMergedPullRequests(repository, period, { username: 'example', includePrivate: false, maxPages: 1, transport: async url => url.includes('/pulls?') ? json([pull(1)], { link: '<https://api.github.com/repos/example/app/pulls?page=2>; rel="next"' }) : json(repo()) }), /page cap/);
});

test('malformed, incomplete and inconsistent GraphQL responses fail closed', async () => {
  const cases = [
    { ...graph([node(1)]), errors: [] }, graph([node(1, { author: { login: 'other' } })]), graph([node(1, { repository: { nameWithOwner: 'example/private', isPrivate: true } })]),
    graph([node(1, { mergedAt: null })]), graph([node(1, { mergedAt: 'invalid' })]), graph([node(1), node(1)]), graph([node(1), node(2, { id: 'PR_1' })]), graph([node(1)], { totalCount: 2 }),
    graph([node(1)], { totalCount: 1, pageInfo: { hasNextPage: true, endCursor: 'same' } }), graph([node(1)], { totalCount: 2, pageInfo: { hasNextPage: true, endCursor: null } }),
    graph([node(1, { updatedAt: '2026-12-10T13:00:00Z' }), node(2)]), { data: { user: null } },
  ];
  for (const value of cases) await assert.rejects(collectMergedPullRequests(configFor(), period, { username: 'example', token: 'public', includePrivate: false, transport: async () => json(value) }));
});

test('unsafe REST pagination, duplicates and mismatched repositories are rejected', async () => {
  const config = configFor({ scope: 'repositories', repositories: 'example/app' });
  for (const next of ['https://outside.test/pulls?page=2', 'https://api.github.com/repos/other/app/pulls?page=2', 'https://api.github.com/repos/example/app/pulls?page=1']) {
    let calls = 0;
    await assert.rejects(collectMergedPullRequests(config, period, { username: 'example', includePrivate: false, transport: async url => { calls++; return url.includes('/pulls?') ? json([pull(1)], { link: `<${next}>; rel="next"` }) : json(repo()); } }), /pagination/);
    assert.equal(calls, 2);
  }
  for (const records of [[pull(1), pull(1)], [pull(1, { base: { repo: repo('other/app') } })], [pull(1, { merged_at: undefined })], [pull(1, { url: 'https://api.github.com/repos/other/app/pulls/1' })]]) {
    await assert.rejects(collectMergedPullRequests(config, period, { username: 'example', includePrivate: false, transport: async url => url.includes('/pulls?') ? json(records) : json(repo()) }));
  }
});

test('private profile merged PRs require same-user read:user plus repo, with no contribution query', async () => {
  const config = configFor();
  for (const scopes of ['read:user', 'repo', '']) {
    let queries = 0;
    await assert.rejects(collectActionCard(config, { includePrivate: true, token: 'ghp_fixture', now, transport: async url => { if (url.endsWith('/graphql')) queries++; return json({ login: 'example' }, { 'x-oauth-scopes': scopes }); } }));
    assert.equal(queries, 0);
  }
  const snapshot = await collectActionCard(config, { includePrivate: true, token: 'ghp_fixture', now, transport: async (url, init) => {
    if (url.endsWith('/user')) return json({ login: 'example' }, { 'x-oauth-scopes': 'read:user, repo' });
    assert.match(JSON.parse(init.body).query, /MergedPullRequests/);
    return json(graph([node(1, { repository: { nameWithOwner: 'other/secret', isPrivate: true } })]));
  } });
  assert.equal(snapshot.metrics.merged_prs.value, 1);
  const svg = renderCard(config, snapshot);
  assert.match(svg, /Private data enabled/);
  assert.doesNotMatch(svg, /other\/secret|ghp_fixture|PR_1/);
  assert.throws(() => collectionAccessPolicy(config, { environment: 'personal', includePrivate: true, evidence: { publicOnly: false, publicProfile: true, privateProfile: true, privateOwnedRepositories: true, verifiedRepositories: [] } }), /merged pull request access/);
});

test('public Action profile verification rejects private scopes before merged collection', async () => {
  const config = configFor();
  await assert.rejects(collectActionCard(config, { includePrivate: false, token: 'ghp_fixture', now, transport: async () => json({ login: 'example' }, { 'x-oauth-scopes': 'repo' }) }), /no private access/);
  const snapshot = await collectActionCard(config, { includePrivate: false, token: 'ghp_fixture', now, transport: async url => url.endsWith('/user') ? json({ login: 'example' }, { 'x-oauth-scopes': '' }) : json(graph([node(1)])) });
  assert.equal(snapshot.metrics.merged_prs.value, 1);
  await assert.rejects(collectCard(config, { now, token: 'public', transport: async () => { throw new Error('Unverified request'); } }), /confirmation/);
});

test('demo and missing-data rendering keep merged PRs optional and old snapshots compatible', async () => {
  const config = configFor({ show: 'stars,commits,prs,merged_prs,issues,languages,activity,streaks' });
  const snapshot = await collectCard(config, { demo: true, now });
  assert.equal(snapshot.metrics.merged_prs.value, 27);
  assert.match(renderCard(config, snapshot), /Merged PRs: 27/);
  delete snapshot.metrics.merged_prs;
  const old = createDataSnapshot(config, { scope: 'profile', visibility: 'public', cache: 'public', anonymousProfileCounts: true }, now(), snapshot.metrics, snapshot.period);
  assert.equal(old.status, 'partial');
  assert.match(renderCard(config, old), /Merged PRs: unavailable/);
});

test('Action merged PR failures preserve the previous SVG and publish no outputs', async t => {
  const root = await mkdtemp(join(tmpdir(), 'gitography-merged-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'assets'));
  const destination = join(root, 'assets/card.svg'), channel = join(root, 'runner-output');
  await writeFile(destination, 'last-valid-image');
  await writeFile(channel, '');
  await assert.rejects(runAction({ GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: root, GITHUB_OUTPUT: channel, INPUT_USERNAME: 'example', INPUT_SCOPE: 'repositories', INPUT_REPOSITORIES: 'example/app', INPUT_SHOW: 'merged_prs', INPUT_OUTPUT: 'assets/card.svg' }, { now, transport: async url => url.includes('/pulls?') ? new Response('{}', { status: 403 }) : json(repo()) }));
  assert.equal(await readFile(destination, 'utf8'), 'last-valid-image');
  assert.equal(await readFile(channel, 'utf8'), '');
});
