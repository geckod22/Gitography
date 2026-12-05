import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectProfileOverview } from '../src/node/profile-overview.ts';
import { renderOverview } from '../src/core/render.ts';

const config = normalizeConfiguration({ username: 'example' });
const now = () => new Date('2026-11-27T12:00:00Z');
const json = (value, headers = {}) => new Response(JSON.stringify(value), { headers });
function transport(url, init) {
  assert.equal(init.headers.get('authorization'), 'Bearer synthetic-public-token');
  assert.equal(init.redirect, 'manual');
  if (url.endsWith('/graphql')) {
    const request = JSON.parse(init.body);
    assert.equal(request.variables.from, '2025-11-28T00:00:00.000Z');
    return json({ data: { user: { contributionsCollection: {
      startedAt: request.variables.from, endedAt: request.variables.to,
      totalCommitContributions: 12, totalIssueContributions: 2, totalPullRequestContributions: 3,
    } } } });
  }
  return json([{ owner: { login: 'example' }, full_name: 'example/app', private: false, stargazers_count: 7 }]);
}
const options = { token: 'synthetic-public-token', publicOnlyConfirmed: true, transport, now };

test('live profile bridge maps period counts and public owned stars into a renderable snapshot', async () => {
  const snapshot = await collectProfileOverview(config, options);
  assert.equal(snapshot.scope, 'profile');
  assert.equal(snapshot.metrics.stars.value, 7);
  assert.equal(snapshot.metrics.commits.value, 12);
  assert.equal(snapshot.metrics.prs.value, 3);
  assert.equal(snapshot.metrics.issues.value, 2);
  assert.equal(snapshot.period.dates.length, 365);
  assert.equal(snapshot.metrics.stars.provenance.source, 'rest');
  assert.equal(snapshot.metrics.commits.provenance.source, 'graphql');
  const svg = renderOverview(config, snapshot);
  assert.match(svg, /GitHub profile/);
  assert.ok(!svg.includes('Sample data'));
  assert.ok(!JSON.stringify(snapshot).includes('synthetic-public-token'));
});

test('profile credential presence alone does not authorize public collection', async () => {
  await assert.rejects(collectProfileOverview(config, { ...options, publicOnlyConfirmed: false }), /confirmation/);
  await assert.rejects(collectProfileOverview(config, { ...options, token: undefined }), /confirmation/);
});

test('profile bridge rejects GraphQL partial errors and mismatched time windows', async () => {
  await assert.rejects(collectProfileOverview(config, { ...options, transport: async () => json({ errors: [{ message: 'secret upstream text' }] }) }), /partial data was rejected/);
  await assert.rejects(collectProfileOverview(config, { ...options, transport: async () => json({ data: { user: { contributionsCollection: { startedAt: '2000-01-01', endedAt: '2001-01-01' } } } }) }), /period/);
});

test('private repository records cannot enter public profile star totals', async () => {
  await assert.rejects(collectProfileOverview(config, { ...options, transport: async (url, init) => url.endsWith('/graphql') ? transport(url, init) : json([{ owner: { login: 'example' }, full_name: 'example/private', private: true, stargazers_count: 5 }]) }), /visibility/);
});

test('profile stars follow safe pagination and retain all owned repositories', async () => {
  const snapshot = await collectProfileOverview(config, { ...options, transport: async (url, init) => {
    if (url.endsWith('/graphql')) return transport(url, init);
    const second = new URL(url).searchParams.get('page') === '2';
    return json([{ owner: { login: 'example' }, full_name: `example/${second ? 'b' : 'a'}`, private: false, stargazers_count: 2 }], second ? {} : { link: '<https://api.github.com/user/123/repos?page=2>; rel="next"' });
  } });
  assert.equal(snapshot.metrics.stars.value, 4);
});
