import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectCard } from '../src/core/card-data.ts';
import { collectActionCard } from '../src/action/data.ts';
import { runAction } from '../src/action/run.ts';
import { renderCard } from '../src/core/render-card.ts';
import { unavailableMetric } from '../src/core/results.ts';

const now = () => new Date('2024-03-01T12:00:00Z');
const configFor = (values = {}) => normalizeConfiguration({ username: 'example', show: 'activity,streaks', streak_period: 'all-time', ...values });
const json = (value, scopes) => new Response(JSON.stringify(value), { headers: scopes === undefined ? {} : { 'x-oauth-scopes': scopes } });
function replay(variant = '', privateMode = false) {
  const calls = [];
  const transport = async (url, init) => {
    calls.push({ url, ...(init.body ? JSON.parse(init.body) : {}) });
    assert.equal(new URL(url).origin, 'https://api.github.com');
    assert.equal(init.headers.get('authorization'), 'Bearer ghp_fixture');
    if (url.endsWith('/user')) return json({ login: 'example' }, privateMode ? 'read:user' : '');
    const { query, variables } = JSON.parse(init.body);
    if (query.includes('ProfileHistoryYears')) return json({ data: { user: { login: variant === 'identity' ? 'other' : 'example', createdAt: '2023-01-01T00:00:00Z', contributionsCollection: { contributionYears: variant === 'years' ? [2023, 2023] : [2024, 2023] } } } });
    const historical = query.includes('ProfileHistoryYear');
    const dates = [];
    for (let time = Date.parse(variables.from); time <= Date.parse(variables.to); time += 86_400_000) {
      const date = new Date(time).toISOString().slice(0, 10);
      dates.push({ date, contributionCount: variant === 'today-zero' && date === '2024-03-01' ? 0 : historical && variant === 'mismatch' && date === '2024-03-01' ? 2 : 1 });
    }
    const total = dates.reduce((sum, day) => sum + day.contributionCount, 0);
    if (historical && variant === 'missing') dates.pop();
    if (historical && variant === 'duplicate') dates[1] = dates[0];
    if (historical && variant === 'failure') return new Response('upstream-private-secret', { status: 403 });
    return json({ ...(historical && variant === 'errors' ? { errors: [{ message: 'upstream-private-secret' }] } : {}), data: { user: { contributionsCollection: {
      startedAt: variables.from, endedAt: variables.to, hasActivityInThePast: historical && variant === 'earlier',
      totalCommitContributions: 0, totalPullRequestContributions: 0, totalIssueContributions: 0,
      contributionCalendar: { totalContributions: total + (historical && variant === 'total' ? 1 : 0), weeks: [{ contributionDays: dates }] },
    } } } });
  };
  return { calls, transport };
}

test('all-time history crosses years and leap day without a 365-day cap; visual calendar stays annual', async () => {
  const mock = replay();
  const config = configFor();
  const snapshot = await collectCard(config, { now, token: 'ghp_fixture', publicOnlyConfirmed: true, transport: mock.transport });
  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.metrics.activity.value.days.length, 365);
  assert.equal(snapshot.metrics.activity.value.total, 365);
  assert.deepEqual(snapshot.metrics.activityHistory.value, { from: '2023-01-01', to: now().toISOString(), activeDays: 426, currentStreak: 426, longestStreak: 426, currentThrough: '2024-03-01' });
  assert.equal(mock.calls.length, 4);
  assert.equal(mock.calls.filter(call => call.query?.includes('ProfileHistoryYear(')).length, 2);
  const svg = renderCard(config, snapshot);
  assert.match(svg, /365 contributions/);
  assert.match(svg, /Current streak: 426 days/);
  assert.match(svg, /Profile history · 2023–2024/);
  assert.ok(!svg.includes('not lifetime records') && !svg.includes('ghp_fixture'));
});

test('empty partial today preserves the historical streak through yesterday', async () => {
  const mock = replay('today-zero');
  const snapshot = await collectCard(configFor(), { now, token: 'ghp_fixture', publicOnlyConfirmed: true, transport: mock.transport });
  assert.equal(snapshot.metrics.activityHistory.value.currentStreak, 425);
  assert.equal(snapshot.metrics.activityHistory.value.currentThrough, '2024-02-29');
});

test('all-time requires explicit profile summary configuration and the existing credential gate', async () => {
  for (const values of [{ show: 'stars' }, { show: 'activity' }, { scope: 'repositories', repositories: 'example/app' }]) assert.throws(() => configFor(values), /All-time/);
  await assert.rejects(collectCard(configFor(), { now, transport: () => { throw new Error('Unexpected request'); } }), /confirmation/);
});

test('history rejects malformed, incomplete or inconsistent coverage without exposing upstream details', async () => {
  for (const variant of ['identity', 'years', 'missing', 'duplicate', 'failure', 'errors', 'total', 'earlier', 'mismatch']) {
    const mock = replay(variant);
    await assert.rejects(collectCard(configFor(), { now, token: 'ghp_fixture', publicOnlyConfirmed: true, transport: mock.transport }), error => !/ghp_fixture|upstream-private-secret/.test(error.message));
  }
});

test('public and authorized private Actions collect history using the same verified token', async () => {
  for (const privateMode of [false, true]) {
    const mock = replay('', privateMode);
    const config = configFor({ show: 'streaks' });
    const snapshot = await collectActionCard(config, { now, token: 'ghp_fixture', includePrivate: privateMode, transport: mock.transport });
    assert.equal(snapshot.metrics.activityHistory.value.longestStreak, 426);
    assert.equal(snapshot.visibility, privateMode ? 'private-authorized' : 'public');
    assert.equal(mock.calls[0].url, 'https://api.github.com/user');
    assert.equal(mock.calls.length, 5);
    assert.equal(renderCard(config, snapshot).includes('Private data enabled'), privateMode);
    assert.ok(!renderCard(config, snapshot).includes('data-date='));
    assert.match(renderCard(config, snapshot), /width="580" height="276"/);
  }
});

test('missing historical results never silently fall back to annual records', async () => {
  const config = configFor();
  const snapshot = await collectCard(config, { now, demo: true });
  snapshot.metrics.activityHistory = unavailableMetric(['coverage-unknown']);
  const svg = renderCard(config, snapshot);
  assert.match(svg, /Streak statistics unavailable/);
  assert.equal([...svg.matchAll(/>—<\/text>/g)].length, 3);
});

test('demo historical summaries are deterministic and never contact GitHub', async () => {
  const config = configFor({ activity_style: 'constellation' });
  const snapshot = await collectCard(config, { now, demo: true, transport: () => { throw new Error('Demo contacted GitHub'); } });
  assert.equal(snapshot.metrics.activityHistory.status, 'complete');
  assert.equal(snapshot.metrics.activityHistory.value.from, '2022-01-01');
  assert.equal(renderCard(config, snapshot, { demo: true }), renderCard(config, await collectCard(config, { now, demo: true }), { demo: true }));
});

test('a historical collection failure preserves the previous Action SVG and publishes no success outputs', async t => {
  const root = await mkdtemp(join(tmpdir(), 'gitography-history-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const checkout = join(root, 'checkout');
  await mkdir(checkout);
  await writeFile(join(checkout, 'card.svg'), 'previous-valid-svg');
  const channel = join(root, 'runner-output');
  await writeFile(channel, '');
  const mock = replay('failure');
  await assert.rejects(runAction({ GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: checkout, GITHUB_OUTPUT: channel, INPUT_USERNAME: 'example', INPUT_SHOW: 'activity,streaks', INPUT_STREAK_PERIOD: 'all-time', INPUT_TOKEN: 'ghp_fixture', INPUT_OUTPUT: 'card.svg' }, { now, transport: mock.transport, command: () => {} }), /collection failed/);
  assert.equal(await readFile(join(checkout, 'card.svg'), 'utf8'), 'previous-valid-svg');
  assert.equal(await readFile(channel, 'utf8'), '');
});
