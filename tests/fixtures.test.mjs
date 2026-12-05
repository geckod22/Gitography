import test from 'node:test';
import assert from 'node:assert/strict';
import { fixtureTransport } from './helpers/fixture-transport.mjs';
import { collectProfileOverview } from '../src/core/profile-overview.ts';
import { collectRepositoryActivity } from '../src/core/repository-activity.ts';
import { collectCalendar } from '../src/core/calendar-data.ts';
import { normalizeConfiguration } from '../src/core/config.ts';
import { createActivityPeriod } from '../src/core/results.ts';
import { createClient } from '../src/core/github-client.ts';
import { aggregateLanguages } from '../src/core/languages.ts';

const now = () => new Date('2026-11-27T12:00:00Z');

test('public fixture covers production pagination, owned stars, and language bytes', async () => {
  const replay = fixtureTransport('public-pagination');
  const config = normalizeConfiguration({ username: 'example', show: 'stars' });
  const snapshot = await collectProfileOverview(config, { token: undefined, publicOnlyConfirmed: false, now, transport: replay.transport });
  assert.equal(snapshot.metrics.stars.value, 6);
  const client = createClient({ username: 'example', transport: replay.transport });
  const languages = (await client.request('https://api.github.com/repos/example/app/languages')).value;
  assert.deepEqual(aggregateLanguages([Object.entries(languages).map(([name, bytes]) => ({ name, bytes }))]), [
    { name: 'TypeScript', bytes: 300 }, { name: 'C++', bytes: 100 },
  ]);
  replay.assertExhausted();
});

for (const [name, expected] of [['private-activity', 'complete'], ['private-denied', 'error']]) {
  test(name + ' fixture preserves explicit private activity semantics', async () => {
    const replay = fixtureTransport(name);
    const result = await collectRepositoryActivity({ username: 'example', repository: 'example/private', token: 'synthetic-test-token', includePrivate: true,
      excludeRepositories: [], window: createActivityPeriod(now()), transport: replay.transport });
    replay.assertExhausted();
    assert.equal(result.status, expected);
    if (expected === 'complete') {
      assert.deepEqual(result.counts, { commits: 2, pullRequests: 1, issues: 1 });
      assert.equal(result.calendar['2026-11-26'], 2);
      assert.equal(result.calendar['2026-11-27'], 2);
    } else assert.equal(result.counts, null);
    assert.ok(!JSON.stringify(result).includes('synthetic-test-token'));
  });
}

for (const name of ['profile-aggregates', 'graphql-partial-error']) {
  test(name + ' fixture validates complete production profile calendar data', async () => {
    const replay = fixtureTransport(name);
    const config = normalizeConfiguration({ username: 'example', show: 'activity' });
    const collect = () => collectCalendar(config, { token: 'synthetic-test-token', publicOnlyConfirmed: true, transport: replay.transport, now });
    if (name === 'profile-aggregates') {
      const snapshot = await collect();
      assert.equal(snapshot.metrics.activity.status, 'complete');
      assert.equal(snapshot.metrics.activity.value.total, 8);
      assert.equal(snapshot.metrics.activity.value.days.length, 365);
      assert.ok(!JSON.stringify(snapshot).includes('synthetic-test-token'));
    } else await assert.rejects(collect, /partial data was rejected/);
    replay.assertExhausted();
  });
}

for (const name of ['rate-limited', 'timeout']) {
  test(name + ' fixture cannot turn a failed production collection into zero statistics', async () => {
    const replay = fixtureTransport(name);
    const config = normalizeConfiguration({ username: 'example', show: 'stars' });
    await assert.rejects(collectProfileOverview(config, { token: undefined, publicOnlyConfirmed: false, transport: replay.transport, now }));
    replay.assertExhausted();
  });
}

test('fixture replay rejects missing routes without falling back to the network', async () => {
  const replay = fixtureTransport('timeout');
  await assert.rejects(replay.transport('https://attacker.invalid/'), /did not match/);
  assert.throws(() => replay.assertExhausted(), /Not all/);
});
