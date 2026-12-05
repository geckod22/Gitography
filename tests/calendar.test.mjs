import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfiguration } from '../src/core/config.ts';
import { createActivityPeriod, unavailableMetric } from '../src/core/results.ts';
import { renderCalendar } from '../src/core/render-calendar.ts';
import { collectCalendar } from '../src/node/calendar-data.ts';
import { fixtureTransport } from './helpers/fixture-transport.mjs';

const now = () => new Date('2026-11-27T12:00:00Z');
const profile = normalizeConfiguration({ username: 'example', show: 'activity' });
const selected = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/app,example/excluded', exclude_repos: 'example/excluded', show: 'activity' });

test('profile calendar fixture maps exactly 365 days including anonymous counts', async () => {
  const replay = fixtureTransport('profile-aggregates');
  const snapshot = await collectCalendar(profile, { token: 'synthetic', publicOnlyConfirmed: true, now, transport: replay.transport });
  replay.assertExhausted();
  assert.equal(snapshot.metrics.activity.value.total, 8);
  assert.equal(snapshot.metrics.activity.value.days.length, 365);
  const svg = renderCalendar(profile, snapshot);
  assert.equal((svg.match(/data-date=/g) ?? []).length, 365);
  assert.match(svg, /8 contributions/);
  assert.match(svg, /anonymous counts/);
});
test('profile calendar does not infer public authorization from token presence', async () => {
  await assert.rejects(collectCalendar(profile, { token: 'synthetic', now }), /confirmation/);
});
test('missing or duplicate profile dates cannot silently become zero days', async () => {
  const period = createActivityPeriod(now());
  for (const variant of ['missing', 'duplicate', 'total']) {
    const dates = period.dates.map(date => ({ date, contributionCount: 0 }));
    if (variant === 'missing') dates.pop();
    if (variant === 'duplicate') dates[1] = dates[0];
    const transport = async () => new Response(JSON.stringify({ data: { user: { contributionsCollection: {
      startedAt: period.from, endedAt: period.to, contributionCalendar: { totalContributions: variant === 'total' ? 1 : 0, weeks: [{ contributionDays: dates }] },
    } } } }));
    await assert.rejects(collectCalendar(profile, { token: 'synthetic', publicOnlyConfirmed: true, now, transport }));
  }
});
test('repository calendar excludes entire repositories and labels event semantics', async () => {
  const requests = [];
  const transport = async url => {
    requests.push(url);
    assert.ok(!url.includes('excluded'));
    const path = new URL(url).pathname;
    const body = path.endsWith('/commits') ? [{ sha: 'synthetic', author: { login: 'example' }, commit: { committer: { date: '2026-11-27T01:00:00Z' } } }]
      : path.endsWith('/pulls') || path.endsWith('/issues') ? [] : { full_name: 'example/app', private: false, default_branch: 'main' };
    return new Response(JSON.stringify(body));
  };
  const snapshot = await collectCalendar(selected, { now, transport });
  assert.equal(requests.length, 4);
  assert.equal(snapshot.metrics.activity.value.total, 1);
  const svg = renderCalendar(selected, snapshot);
  assert.match(svg, /1 repository events/);
  assert.ok(!svg.includes('Includes anonymous'));
});
test('partial collection does not draw an apparently empty complete heatmap', async () => {
  const snapshot = await collectCalendar(profile, { demo: true, now });
  snapshot.metrics.activity = unavailableMetric(['rate-limited']);
  const svg = renderCalendar(profile, snapshot);
  assert.match(svg, /Calendar unavailable/);
  assert.ok(!svg.includes('data-date='));
});
test('demo calendar is deterministic, escapes titles and fits leap-year periods', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'activity', title: '<script>&test' });
  const clock = () => new Date('2024-03-01T12:00:00Z');
  const snapshot = await collectCalendar(config, { demo: true, now: clock });
  const svg = renderCalendar(config, snapshot, { demo: true });
  assert.equal(snapshot.metrics.activity.value.days.length, 365);
  assert.ok(svg.includes('2024-02-29'));
  assert.match(svg, /&lt;script&gt;&amp;test/);
  assert.ok(!svg.includes('<script>'));
  assert.match(svg, /Sample data/);
  assert.match(svg, /Today is partial/);
  assert.ok(!svg.includes('NaN'));
});
