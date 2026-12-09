import assert from 'node:assert/strict';
import test from 'node:test';
import { activityStats } from '../src/core/activity-stats.ts';
import { normalizeConfiguration } from '../src/core/config.ts';
import { readActionInputs } from '../src/action/inputs.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectCard } from '../src/node/card-data.ts';
import { createActivityPeriod, calendarValue, unavailableMetric } from '../src/core/results.ts';
import { collectActionCard } from '../src/action/data.ts';

const now = () => new Date('2024-03-01T12:00:00Z');
const period = createActivityPeriod(now());
const calendar = values => calendarValue(period, Object.fromEntries(period.dates.map((date, index) => [date, values[index] ?? 0])));
const statsFor = values => activityStats(period, calendar(values));

test('active days and longest streak measure daily presence, not contribution magnitude', () => {
  const counts = Array(365).fill(0);
  counts.splice(0, 3, 10, 1, 200);
  counts.splice(40, 4, 1, 2, 3, 4);
  assert.deepEqual(statsFor(counts), { activeDays: 7, longestStreak: 4, currentStreak: 0, currentThrough: null });
  assert.deepEqual(statsFor([]), { activeDays: 0, longestStreak: 0, currentStreak: 0, currentThrough: null });
});

test('current streak includes active today or yesterday while today is partial, but not older runs', () => {
  for (const [tail, current, longest, through] of [
    [[0, 1, 1, 2], 3, 3, period.dates[364]],
    [[0, 1, 1, 0], 2, 2, period.dates[363]],
    [[1, 1, 0, 0], 0, 2, null],
    [[1, 1, 0, 1], 1, 2, period.dates[364]],
  ]) {
    const values = [...Array(361).fill(0), ...tail];
    assert.equal(statsFor(values).currentStreak, current);
    assert.equal(statsFor(values).longestStreak, longest);
    assert.equal(statsFor(values).currentThrough, through);
  }
});

test('streaks stop at the 365-date boundary and cross leap days using UTC buckets', () => {
  const full = statsFor(Array(365).fill(1));
  assert.equal(full.activeDays, 365);
  assert.equal(full.currentStreak, 365);
  assert.equal(full.longestStreak, 365);
  const values = period.dates.map(date => ['2024-02-28', '2024-02-29', '2024-03-01'].includes(date) ? 1 : 0);
  assert.equal(statsFor(values).currentStreak, 3);
  assert.equal(statsFor([...Array(364).fill(1), 0]).currentStreak, 364);
});

test('statistics reject incomplete, duplicate, inconsistent and invalid calendars without mutating input', () => {
  const input = calendar(Array(365).fill(1));
  const original = JSON.stringify(input);
  assert.equal(activityStats(period, { ...input, days: [...input.days].reverse() }).longestStreak, 365);
  for (const invalid of [
    { ...input, days: input.days.slice(1) },
    { ...input, days: [input.days[0], ...input.days.slice(0, -1)] },
    { ...input, total: 0 },
    { ...input, days: input.days.map((day, index) => index ? day : { ...day, count: -1 }) },
  ]) assert.throws(() => activityStats(period, invalid));
  assert.equal(JSON.stringify(input), original);
});

test('Action normalization and rendering expose separate streak panels for all styles, themes and scopes', async () => {
  assert.deepEqual(readActionInputs({ INPUT_USERNAME: 'example', INPUT_SHOW: ' streaks ' }).config.show, ['streaks']);
  for (const scope of ['profile', 'repositories']) for (const theme of ['github-dark', 'github-light']) for (const style of ['calendar', 'pulse', 'firefly', 'garden', 'city', 'constellation']) {
    const config = normalizeConfiguration({ username: 'example', scope, theme, show: 'activity,streaks', activity_style: style, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectCard(config, { demo: true, now });
    snapshot.visibility = 'private-authorized';
    const svg = renderCard(config, snapshot, { demo: true });
    assert.match(svg, /width="580" height="638"/);
    assert.match(svg, /Active days/);
    assert.match(svg, /Current streak/);
    assert.match(svg, /Longest streak/);
    assert.match(svg, /not lifetime records/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Today is partial/);
    assert.match(svg, /Fictional sample data/);
    const expected = activityStats(snapshot.period, snapshot.metrics.activity.value);
    assert.ok(svg.includes(`Active days: ${expected.activeDays}. Current streak: ${expected.currentStreak} days`));
    const noSummary = { ...config, show: ['activity'] };
    const baseline = normalizeConfiguration({ username: 'example', scope, theme, show: 'activity', activity_style: style, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    assert.equal(renderCard(noSummary, snapshot), renderCard(baseline, snapshot));
  }
});

test('unavailable or partial activity never renders fabricated zero statistics', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'streaks' });
  const snapshot = await collectCard(config, { demo: true, now });
  for (const status of ['partial', 'unavailable']) {
    snapshot.metrics.activity = status === 'partial' ? { ...snapshot.metrics.activity, status, issues: ['pagination-limit'] } : unavailableMetric(['rate-limited']);
    const svg = renderCard(config, snapshot);
    assert.match(svg, /Streak statistics unavailable/);
    assert.equal([...svg.matchAll(/>—<\/text>/g)].length, 3);
    assert.ok(!svg.includes('Active days: 0'));
  }
});

test('streaks compose as a separate section and work without a visible calendar', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'languages,activity,streaks,stars' });
  const svg = renderCard(config, await collectCard(config, { demo: true, now }));
  assert.match(svg, /width="580" height="1312"/);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  const standalone = { ...config, show: ['streaks'] };
  const data = await collectCard(standalone, { demo: true, now });
  const still = renderCard(standalone, data);
  assert.match(still, /width="580" height="276"/);
  assert.ok(!still.includes('data-date='));
  assert.match(still, /Last 365 days/);
});

test('all seven interleaved sections fit declared composition bounds', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'stars,languages,commits,activity,prs,streaks,issues' });
  const snapshot = await collectCard(config, { demo: true, now });
  snapshot.metrics.languages.value = Array.from({ length: 7 }, (_, index) => ({ name: `Language ${index}`, bytes: 10 }));
  const svg = renderCard(config, snapshot);
  assert.match(svg, /width="580" height="2254"/);
  assert.deepEqual([...svg.matchAll(/<title id="section-\d+-title">([^<]+)<\/title>/g)].map(match => match[1]), ['GitHub profile', 'Repository languages', 'GitHub profile', 'Activity calendar', 'GitHub profile', 'Activity streaks', 'GitHub profile']);
});

test('private repository streak-only cards collect all calendar kinds and expose only aggregates', async () => {
  const config = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/private-project', show: 'streaks' });
  const calls = [];
  const snapshot = await collectActionCard(config, { now, token: 'github_pat_fixture', includePrivate: true, transport: async url => {
    const path = new URL(url).pathname;
    calls.push(path);
    return new Response(JSON.stringify(path.endsWith('/commits') ? [{ sha: 'synthetic', author: { login: 'example' }, commit: { committer: { date: now().toISOString() } } }]
      : path.endsWith('/pulls') || path.endsWith('/issues') ? [] : { full_name: 'example/private-project', private: true, default_branch: 'main' }));
  } });
  for (const route of ['/commits', '/pulls', '/issues']) assert.ok(calls.some(path => path.endsWith(route)));
  assert.equal(snapshot.status, 'complete');
  const svg = renderCard(config, snapshot);
  assert.match(svg, /Private data enabled/);
  assert.match(svg, /Active days: 1/);
  assert.ok(!/example\/private-project|github_pat_fixture|data-date=/.test(svg));
});
