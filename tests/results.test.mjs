import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectionAccessPolicy } from '../src/core/access.ts';
import { createActivityPeriod, unavailableMetric, measuredMetric, countValue, languageBytesValue, calendarValue, createDataSnapshot } from '../src/core/results.ts';

const now = new Date('2026-11-27T12:00:00Z');
const origin = { source: 'graphql', observedAt: now.toISOString() };
const config = normalizeConfiguration({ username: 'example', show: 'commits,activity' });
const policy = collectionAccessPolicy(config, { environment: 'personal', includePrivate: false,
  evidence: { publicOnly: true, publicProfile: true, privateProfile: false, privateOwnedRepositories: false, verifiedRepositories: [] } });
const empty = () => Object.fromEntries(['stars', 'commits', 'prs', 'issues', 'languages', 'activity'].map(key => [key, unavailableMetric(['not-requested'])]));

test('period always contains 365 UTC dates, including leap days and partial today', () => {
  for (const instant of ['2026-11-27T12:00:00Z', '2024-03-01T00:00:00Z', '2025-01-01T02:00:00Z']) {
    const period = createActivityPeriod(new Date(instant));
    assert.equal(new Set(period.dates).size, 365);
    assert.equal(period.dates.at(-1), instant.slice(0, 10));
    assert.equal(Date.parse(period.to), Date.parse(instant));
    assert.equal(period.todayPartial, true);
    assert.equal(period.from, `${period.dates[0]}T00:00:00.000Z`);
  }
});

test('period date generation matches UTC Date arithmetic across months and leap-century boundaries', () => {
  const instants = ['1900-03-01T12:34:56Z', '2000-03-01T00:00:00Z', '2100-03-01T00:00:00Z', '2400-03-01T00:00:00Z', '0001-01-01T00:00:00Z', '+010000-01-01T00:00:00Z'];
  for (let year = 2020; year <= 2028; year++) for (let month = 0; month < 12; month++) {
    instants.push(new Date(Date.UTC(year, month, 1, 23, 59, 59)).toISOString());
    instants.push(new Date(Date.UTC(year, month + 1, 0)).toISOString());
  }
  for (const instant of instants) {
    const now = new Date(instant);
    const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const expected = Array.from({ length: 365 }, (_, index) => new Date(end - (364 - index) * 86_400_000).toISOString().slice(0, 10));
    assert.deepEqual(createActivityPeriod(now).dates, expected, instant);
  }
});

test('snapshot reuses the collection cutoff while recording a later completion across UTC midnight', () => {
  const cutoff = new Date('2026-11-27T23:59:59Z');
  const finished = new Date('2026-11-28T00:00:02Z');
  const period = createActivityPeriod(cutoff);
  const metrics = empty();
  metrics.commits = measuredMetric(0, { source: 'graphql', observedAt: cutoff.toISOString() });
  const snapshot = createDataSnapshot(config, policy, finished, metrics, period);
  assert.equal(snapshot.collectedAt, finished.toISOString());
  assert.equal(snapshot.period.to, cutoff.toISOString());
  assert.equal(snapshot.period.dates.at(-1), '2026-11-27');
  assert.throws(() => createDataSnapshot(config, policy, cutoff, metrics, createActivityPeriod(finished)), /period/);
});

test('complete zero and unavailable are distinct; partial results require issue codes', () => {
  assert.equal(measuredMetric(countValue(0), origin).value, 0);
  assert.equal(unavailableMetric(['permission-denied']).value, null);
  assert.equal(measuredMetric(countValue(2), origin, ['pagination-limit']).status, 'partial');
  assert.throws(() => measuredMetric(0, origin, []));
  assert.throws(() => measuredMetric(0, origin, ['not-requested']));
  assert.throws(() => unavailableMetric(['raw private API error']));
});

test('invalid numeric values cannot become valid counts', () => {
  for (const value of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => countValue(value));
});

test('language byte data retains fetched languages outside the exclusion registry', () => {
  assert.deepEqual(languageBytesValue([{ name: 'An uncommon language', bytes: 10 }]), [{ name: 'An uncommon language', bytes: 10 }]);
  assert.throws(() => languageBytesValue([{ name: 'Lua', bytes: 1 }, { name: 'lua', bytes: 2 }]));
  assert.throws(() => languageBytesValue([{ name: 'Lua', bytes: -1 }]));
});

test('calendar requires every period date and derives its total from daily counts', () => {
  const period = createActivityPeriod(now);
  const counts = Object.fromEntries(period.dates.map(date => [date, 0]));
  counts['2026-11-27'] = 7;
  const result = calendarValue(period, counts);
  assert.equal(result.total, 7);
  assert.equal(result.days.length, 365);
  delete counts['2026-11-27'];
  assert.throws(() => calendarValue(period, counts));
  counts['1900-01-01'] = 7;
  assert.throws(() => calendarValue(period, counts));
  assert.throws(() => calendarValue({ ...period, dates: period.dates.map((date, index) => index === 1 ? period.dates[0] : date) }, counts));
});

test('snapshot status uses requested metrics only, without replacing failures with zeros', () => {
  const metrics = empty();
  assert.equal(createDataSnapshot(config, policy, now, metrics).status, 'unavailable');
  metrics.commits = measuredMetric(0, origin);
  metrics.activity = unavailableMetric(['rate-limited']);
  assert.equal(createDataSnapshot(config, policy, now, metrics).status, 'partial');
  const period = createActivityPeriod(now);
  metrics.activity = measuredMetric(calendarValue(period, Object.fromEntries(period.dates.map(date => [date, 0]))), origin);
  const snapshot = createDataSnapshot(config, policy, now, metrics);
  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.metrics.stars.status, 'unavailable');
  assert.equal(snapshot.activityDefinition, 'github-profile-contributions');
  assert.equal(snapshot.selectedRepositoryCount, null);
});

test('repository snapshot preserves scope and isolated private policy without repository names', () => {
  const selected = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/private', show: 'commits' });
  const access = collectionAccessPolicy(selected, { environment: 'personal', includePrivate: true,
    evidence: { publicOnly: false, publicProfile: false, privateProfile: false, privateOwnedRepositories: false, verifiedRepositories: ['example/private'] } });
  const metrics = empty();
  metrics.commits = measuredMetric(3, { ...origin, source: 'rest' });
  const snapshot = createDataSnapshot(selected, access, now, metrics);
  assert.equal(snapshot.cache, 'isolated-personal');
  assert.equal(snapshot.selectedRepositoryCount, 1);
  assert.equal(snapshot.activityDefinition, 'selected-repository-activity');
  assert.ok(!JSON.stringify(snapshot).includes('example/private'));
  assert.throws(() => createDataSnapshot(selected, policy, now, metrics));
});

test('observation timestamps support freshness checks and reject future observations', () => {
  const metrics = empty();
  metrics.commits = measuredMetric(1, { ...origin, observedAt: '2026-11-26T10:00:00Z' });
  assert.equal(createDataSnapshot(config, policy, now, metrics).metrics.commits.provenance.observedAt, '2026-11-26T10:00:00.000Z');
  metrics.commits = measuredMetric(1, { ...origin, observedAt: '2026-11-28T10:00:00Z' });
  assert.throws(() => createDataSnapshot(config, policy, now, metrics));
});
