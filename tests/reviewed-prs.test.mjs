import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectCard } from '../src/core/card-data.ts';
import { collectActionCard } from '../src/action/data.ts';
import { collectRepositoryReviews } from '../src/core/reviewed-prs.ts';
import { createActivityPeriod, createDataSnapshot } from '../src/core/results.ts';
import { collectionAccessPolicy } from '../src/core/access.ts';
import { runAction } from '../src/action/run.ts';
import { renderCard } from '../src/core/render-card.ts';

const now = () => new Date('2026-12-11T12:00:00Z');
const period = createActivityPeriod(now());
const configFor = (extra = {}) => normalizeConfiguration({ username: 'example', show: 'reviews', ...extra });
const selected = extra => configFor({ scope: 'repositories', repositories: 'example/app', ...extra });
const json = (value, headers = {}) => new Response(JSON.stringify(value), { headers });
const repo = (privateMode = false) => ({ full_name: 'example/app', private: privateMode });
const pull = (number, extra = {}) => ({ number, state: 'closed', url: `https://api.github.com/repos/example/app/pulls/${number}`, base: { repo: repo() }, created_at: '2020-01-01T00:00:00Z', ...extra });
const review = (id, number = 1, extra = {}) => ({ id, pull_request_url: `https://api.github.com/repos/example/app/pulls/${number}`, user: { login: 'example' }, state: 'APPROVED', submitted_at: '2026-12-10T12:00:00Z', ...extra });
const graph = (total, extra = {}) => ({ data: { user: { contributionsCollection: { startedAt: period.from, endedAt: period.to, totalCommitContributions: 0, totalPullRequestContributions: 0, totalIssueContributions: 0, totalPullRequestReviewContributions: total, ...extra } } } });

test('profile reviews request the contribution scalar with explicit shared UTC boundaries', async () => {
  let queries = 0;
  const config = configFor();
  const snapshot = await collectActionCard(config, { token: 'ghp_fixture', includePrivate: false, now, transport: async (url, init) => {
    if (url.endsWith('/user')) return json({ login: 'example' }, { 'x-oauth-scopes': '' });
    assert.equal(url, 'https://api.github.com/graphql');
    assert.equal(init.headers.get('authorization'), 'Bearer ghp_fixture');
    const body = JSON.parse(init.body);
    assert.match(body.query, /totalPullRequestReviewContributions/);
    assert.equal(body.variables.reviews, true);
    assert.equal(body.variables.from, period.from);
    assert.equal(body.variables.to, period.to);
    queries++;
    return json(graph(3));
  } });
  assert.equal(queries, 1);
  assert.equal(snapshot.metrics.reviews.value, 3);
  assert.equal(snapshot.metrics.activity.status, 'unavailable');
  assert.match(renderCard(config, snapshot), /PRs reviewed: 3/);
  assert.match(renderCard(config, snapshot), /Unique PRs/);
});

test('reviews remain opt-in, require verified profile access and validate complete counts', async () => {
  const config = configFor();
  await assert.rejects(collectCard(config, { token: 'public', now }), /confirmation/);
  assert.throws(() => collectionAccessPolicy(config, { environment: 'personal', includePrivate: false, evidence: null }), /not been verified/);
  for (const value of [graph(-1), graph(1.5), graph(null), graph(undefined), graph(2, { startedAt: '2024-01-01T00:00:00Z' }), { ...graph(2), errors: [] }]) {
    await assert.rejects(collectCard(config, { token: 'public', publicOnlyConfirmed: true, now, transport: async () => json(value) }));
  }
  const defaultConfig = configFor({ show: 'commits' });
  const snapshot = await collectCard(defaultConfig, { token: 'public', publicOnlyConfirmed: true, now, transport: async (url, init) => {
    assert.equal(JSON.parse(init.body).variables.reviews, false);
    return json(graph(undefined));
  } });
  assert.equal(snapshot.metrics.reviews, undefined);
  assert.equal(snapshot.status, 'complete');
});

test('private profile reviews use same-user read:user without requiring repo access', async () => {
  const config = configFor();
  const snapshot = await collectActionCard(config, { token: 'ghp_fixture', includePrivate: true, now, transport: async (url, init) => {
    if (url.endsWith('/user')) return json({ login: 'example' }, { 'x-oauth-scopes': 'read:user' });
    assert.match(JSON.parse(init.body).query, /totalPullRequestReviewContributions/);
    return json(graph(5));
  } });
  assert.equal(snapshot.metrics.reviews.value, 5);
  assert.equal(snapshot.visibility, 'private-authorized');
  assert.match(renderCard(config, snapshot), /Private data enabled/);
  for (const [login, scopes] of [['other', 'read:user'], ['example', '']]) {
    await assert.rejects(collectActionCard(config, { token: 'ghp_fixture', includePrivate: true, now, transport: async url => {
      assert.ok(url.endsWith('/user'));
      return json({ login }, { 'x-oauth-scopes': scopes });
    } }));
  }
  await assert.rejects(collectActionCard(config, { token: 'ghp_fixture', includePrivate: false, now, transport: async () => json({ login: 'example' }, { 'x-oauth-scopes': 'read:user' }) }), /no private access/);
});

test('repository reviews count PRs once, including old and open PRs, using review submission dates', async () => {
  const records = {
    1: [review(1), review(2, 1, { state: 'COMMENTED' }), review(3, 1, { state: 'CHANGES_REQUESTED' })],
    2: [review(4, 2, { submitted_at: period.from })],
    3: [review(5, 3, { submitted_at: period.to, state: 'DISMISSED', user: { login: 'EXAMPLE' } })],
    4: [review(6, 4, { state: 'PENDING', submitted_at: null }), review(7, 4, { user: { login: 'other' } }), review(8, 4, { user: null })],
    5: [review(9, 5, { submitted_at: '2025-01-01T00:00:00Z' }), review(10, 5, { submitted_at: '2026-12-11T12:00:01Z' })],
  };
  const config = selected({ repositories: 'example/app,example/excluded', exclude_repos: 'example/excluded' });
  const snapshot = await collectCard(config, { now, token: 'unused-private-secret', transport: async (url, init) => {
    assert.equal(init.headers.has('authorization'), false);
    assert.ok(!url.includes('excluded'));
    const target = new URL(url);
    if (target.pathname.endsWith('/reviews')) return json(records[target.pathname.split('/')[5]]);
    if (target.pathname.endsWith('/pulls')) {
      assert.equal(target.searchParams.get('state'), 'all');
      return json([1, 2, 3, 4, 5].map(number => pull(number, { state: number === 2 ? 'open' : 'closed' })));
    }
    return json(repo());
  } });
  assert.equal(snapshot.metrics.reviews.value, 3);
  assert.equal(snapshot.metrics.prs.status, 'unavailable');
  assert.equal(snapshot.metrics.activity.status, 'unavailable');
});

test('repository PR and review pagination is exhaustive and repeated reviews do not inflate totals', async () => {
  const calls = [];
  const total = await collectRepositoryReviews(selected(), period, { username: 'example', includePrivate: false, transport: async url => {
    calls.push(url);
    const target = new URL(url), page = target.searchParams.get('page');
    if (target.pathname.endsWith('/reviews')) return json([review(Number(page))], page === '1' ? { link: '<https://api.github.com/repositories/123/pulls/1/reviews?page=2>; rel="next"' } : {});
    if (target.pathname.endsWith('/pulls')) return page === '1' ? json([pull(1)], { link: '<https://api.github.com/repos/example/app/pulls?page=2>; rel="next"' }) : json([]);
    return json(repo());
  } });
  assert.equal(total, 1);
  assert.equal(calls.length, 5);
});

test('caps, unsafe links, duplicate records, mismatched identities and malformed dates fail closed', async () => {
  const config = selected();
  for (const next of ['https://outside.test/reviews?page=2', 'https://api.github.com/repos/other/app/pulls/1/reviews?page=2', 'https://api.github.com/repos/example/app/pulls/2/reviews?page=2', 'https://api.github.com/repos/example/app/pulls/1/reviews?page=3']) {
    await assert.rejects(collectRepositoryReviews(config, period, { username: 'example', includePrivate: false, transport: async url => url.includes('/reviews?') ? json([review(1)], { link: `<${next}>; rel="next"` }) : url.includes('/pulls?') ? json([pull(1)]) : json(repo()) }), /pagination/);
  }
  for (const records of [[review(1), review(1)], [review(1, 2)], [review(1, 1, { submitted_at: 'invalid' })], [review(1, 1, { state: 'UNKNOWN' })], [review(1, 1, { user: {} })], {}]) {
    await assert.rejects(collectRepositoryReviews(config, period, { username: 'example', includePrivate: false, transport: async url => url.includes('/reviews?') ? json(records) : url.includes('/pulls?') ? json([pull(1)]) : json(repo()) }));
  }
  for (const records of [[pull(1), pull(1)], [pull(1, { base: { repo: { full_name: 'other/app', private: false } } })]]) {
    await assert.rejects(collectRepositoryReviews(config, period, { username: 'example', includePrivate: false, transport: async url => url.includes('/reviews?') ? json([]) : url.includes('/pulls?') ? json(records) : json(repo()) }));
  }
  for (const capReviews of [false, true]) {
    await assert.rejects(collectRepositoryReviews(config, period, { username: 'example', includePrivate: false, maxPages: 1, transport: async url => {
      if (url.includes('/reviews?')) return json([review(1)], capReviews ? { link: '<https://api.github.com/repos/example/app/pulls/1/reviews?page=2>; rel="next"' } : {});
      return url.includes('/pulls?') ? json([pull(1)], capReviews ? {} : { link: '<https://api.github.com/repos/example/app/pulls?page=2>; rel="next"' }) : json(repo());
    } }), /page cap/);
  }
});

test('private selected reviews require endpoint access, redact details and honor visibility', async () => {
  const config = selected();
  const transport = async (url, init) => {
    assert.equal(init.headers.get('authorization'), 'Bearer github_pat_fixture');
    return url.includes('/reviews?') ? json([review(1)]) : url.includes('/pulls?') ? json([pull(1, { base: { repo: repo(true) } })]) : json(repo(true));
  };
  const snapshot = await collectActionCard(config, { token: 'github_pat_fixture', includePrivate: true, now, transport });
  assert.equal(snapshot.metrics.reviews.value, 1);
  const svg = renderCard(config, snapshot);
  assert.match(svg, /Private data enabled/);
  assert.doesNotMatch(svg, /example\/app|github_pat_fixture|pull_request_url/);
  await assert.rejects(collectRepositoryReviews(config, period, { username: 'example', includePrivate: false, transport: async () => json(repo(true)) }), /visibility/);
  await assert.rejects(collectActionCard(config, { token: 'github_pat_fixture', includePrivate: true, now, transport: async (url, init) => url.includes('/reviews?') ? new Response('{}', { status: 403 }) : transport(url, init) }));
});

test('review request budgets fail rather than publish truncated repository totals', async () => {
  let requests = 0;
  await assert.rejects(collectRepositoryReviews(selected(), period, { username: 'example', includePrivate: false, transport: async url => {
    requests++;
    const target = new URL(url), page = Number(target.searchParams.get('page'));
    if (target.pathname.endsWith('/reviews')) return json([]);
    if (target.pathname.endsWith('/pulls')) {
      const items = Array.from({ length: 100 }, (_, index) => pull((page - 1) * 100 + index + 1));
      return json(items, page < 10 ? { link: `<https://api.github.com/repos/example/app/pulls?page=${page + 1}>; rel="next"` } : {});
    }
    return json(repo());
  } }), /request cap/);
  assert.equal(requests, 1000);
});

test('repository reviews do not change opened PRs, calendars or streaks', async () => {
  const config = selected({ show: 'prs,reviews,activity,streaks' });
  const snapshot = await collectCard(config, { now, transport: async url => {
    const target = new URL(url);
    if (target.pathname.endsWith('/reviews')) return json([review(1)]);
    if (target.pathname.endsWith('/pulls')) return json([pull(1, { user: { login: 'example' } })]);
    if (target.pathname.endsWith('/commits') || target.pathname.endsWith('/issues')) return json([]);
    return json({ ...repo(), default_branch: 'main' });
  } });
  assert.equal(snapshot.metrics.reviews.value, 1);
  assert.equal(snapshot.metrics.prs.value, 0);
  assert.equal(snapshot.metrics.activity.value.total, 0);
  assert.match(renderCard(config, snapshot), /Current streak: 0/);
});

test('zero reviews and missing old snapshot metrics remain distinct', async () => {
  for (const config of [configFor(), selected()]) {
    const snapshot = await collectCard(config, { now, token: 'public', publicOnlyConfirmed: true, transport: async url => url.endsWith('/graphql') ? json(graph(0)) : url.includes('/pulls?') ? json([]) : json(repo()) });
    assert.equal(snapshot.status, 'complete');
    assert.equal(snapshot.metrics.reviews.value, 0);
    assert.match(renderCard(config, snapshot), /PRs reviewed: 0/);
    delete snapshot.metrics.reviews;
    const old = createDataSnapshot(config, { scope: config.scope, visibility: 'public', cache: 'public', anonymousProfileCounts: config.scope === 'profile' }, now(), snapshot.metrics, period);
    assert.equal(old.status, 'unavailable');
    assert.match(renderCard(config, old), /PRs reviewed: unavailable/);
  }
});

test('review collection failures preserve the previous Action image and runner outputs', async t => {
  const root = await mkdtemp(join(tmpdir(), 'gitography-reviews-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'assets'));
  await writeFile(join(root, 'assets/card.svg'), 'last-valid-image');
  await writeFile(join(root, 'output'), '');
  await assert.rejects(runAction({ GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: root, GITHUB_OUTPUT: join(root, 'output'), INPUT_USERNAME: 'example', INPUT_SCOPE: 'repositories', INPUT_REPOSITORIES: 'example/app', INPUT_SHOW: 'reviews', INPUT_OUTPUT: 'assets/card.svg' }, { now, transport: async url => url.includes('/reviews?') ? new Response('{}', { status: 403 }) : url.includes('/pulls?') ? json([pull(1)]) : json(repo()) }));
  assert.equal(await readFile(join(root, 'assets/card.svg'), 'utf8'), 'last-valid-image');
  assert.equal(await readFile(join(root, 'output'), 'utf8'), '');
});
