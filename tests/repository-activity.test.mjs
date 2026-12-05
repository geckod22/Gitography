import assert from 'node:assert/strict';
import test from 'node:test';
import { collectRepositoryActivity } from '../src/core/repository-activity.ts';
import { createActivityPeriod } from '../src/core/results.ts';

const window = createActivityPeriod(new Date('2026-11-27T12:00:00Z'));
const date = '2026-11-27T01:00:00Z';
const user = { login: 'example' };
const options = { username: 'example', repository: 'example/private', includePrivate: true, token: 'test-secret', excludeRepositories: [], window };
const json = (data, headers = {}, status = 200) => new Response(JSON.stringify(data), { status, headers });
function transport(url) {
  const path = new URL(url).pathname;
  if (path.endsWith('/commits')) return json([
    { sha: 'a', author: user, commit: { committer: { date } } },
    { sha: 'a', author: user, commit: { committer: { date } } },
    { sha: 'b', author: { login: 'someone-else' }, commit: { committer: { date } } },
  ]);
  if (path.endsWith('/pulls')) return json([{ number: 1, user, created_at: date }]);
  if (path.endsWith('/issues')) return json([
    { number: 1, user, created_at: date, pull_request: {} },
    { number: 2, user, created_at: date },
    { number: 3, user, created_at: '2024-01-01T00:00:00Z' },
  ]);
  return json({ private: true, full_name: 'example/private', default_branch: 'main' });
}

test('repository activity deduplicates commits, separates PRs, filters authors and dates', async () => {
  const result = await collectRepositoryActivity({ ...options, transport });
  assert.equal(result.status, 'complete');
  assert.deepEqual(result.counts, { commits: 1, pullRequests: 1, issues: 1 });
  assert.equal(result.calendar['2026-11-27'], 3);
  assert.equal(Object.keys(result.calendar).length, 365);
  assert.ok(!JSON.stringify(result).includes('test-secret'));
  assert.ok(!JSON.stringify(result).includes('example/private'));
});

test('excluding a repository removes all activity without API requests', async () => {
  const result = await collectRepositoryActivity({ ...options, excludeRepositories: ['EXAMPLE/PRIVATE'], transport: async () => { throw new Error('must not run'); } });
  assert.equal(result.requestCount, 0);
  assert.deepEqual(result.counts, { commits: 0, pullRequests: 0, issues: 0 });
  assert.equal(Object.values(result.calendar).reduce((a, b) => a + b, 0), 0);
});

test('a private token alone cannot enable private activity', async () => {
  const result = await collectRepositoryActivity({ ...options, includePrivate: false, transport });
  assert.equal(result.status, 'error');
  assert.equal(result.requestCount, 1);
  assert.equal(result.counts, null);
});

test('insufficient permissions discard partial private activity', async () => {
  const result = await collectRepositoryActivity({ ...options, transport: async url => new URL(url).pathname.endsWith('/pulls') ? json({}, {}, 403) : transport(url) });
  assert.equal(result.status, 'error');
  assert.equal(result.counts, null);
  assert.equal(result.calendar, null);
});

test('pagination retains filters and follows canonical numeric repository links', async () => {
  const result = await collectRepositoryActivity({ ...options, transport: async url => {
    const parsed = new URL(url);
    if (parsed.pathname.endsWith('/commits')) {
      assert.equal(parsed.searchParams.get('sha'), 'main');
      assert.equal(parsed.searchParams.get('author'), 'example');
      if (parsed.searchParams.get('page') === '1') return json([], { link: '<https://api.github.com/repositories/123/commits?page=2>; rel="next"' });
      return transport(url);
    }
    return transport(url);
  } });
  assert.equal(result.status, 'complete');
  assert.equal(result.requestCount, 5);
});

test('capped pagination reports unavailable totals instead of complete zeros', async () => {
  const result = await collectRepositoryActivity({ ...options, maxPages: 1, transport: async url => new URL(url).pathname.endsWith('/commits') ? json([], { link: '<https://api.github.com/repositories/123/commits?page=2>; rel="next"' }) : transport(url) });
  assert.equal(result.status, 'partial');
  assert.equal(result.counts, null);
});

test('malformed timestamps cannot silently disappear from totals', async () => {
  const result = await collectRepositoryActivity({ ...options, transport: async url => new URL(url).pathname.endsWith('/pulls') ? json([{ number: 1, user, created_at: 'invalid' }]) : transport(url) });
  assert.equal(result.status, 'error');
  assert.equal(result.counts, null);
});

test('malformed activity identifiers cannot create or deduplicate apparently valid counts', async () => {
  for (const id of ['', '  ', 0, null]) {
    const result = await collectRepositoryActivity({ ...options, transport: async url => new URL(url).pathname.endsWith('/commits') ? json([{ sha: id, author: user, commit: { committer: { date } } }]) : transport(url) });
    assert.equal(result.status, 'error');
    assert.equal(result.counts, null);
  }
  for (const id of [0, -1, 1.5, '1', null]) {
    const result = await collectRepositoryActivity({ ...options, transport: async url => new URL(url).pathname.endsWith('/pulls') ? json([{ number: id, user, created_at: date }]) : transport(url) });
    assert.equal(result.status, 'error');
    assert.equal(result.calendar, null);
  }
});
