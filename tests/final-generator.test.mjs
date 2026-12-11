import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectCard } from '../src/node/card-data.ts';
import { publicRepositories } from '../src/core/public-repositories.ts';
import { createClient } from '../src/core/github-client.ts';
import { renderCard } from '../src/core/render-card.ts';

const now = () => new Date('2026-11-28T12:00:00Z');
const json = value => new Response(JSON.stringify(value));

test('stars and language-only compositions never request activity or send unused credentials', async () => {
  for (const scope of ['profile', 'repositories']) {
    const config = normalizeConfiguration({ username: 'example', scope, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}), show: 'stars,languages' });
    const calls = [];
    const snapshot = await collectCard(config, { now, token: 'unused-private-token', transport: async (url, init) => {
      assert.equal(init.headers.has('authorization'), false);
      calls.push(url);
      const repo = { full_name: 'example/app', private: false, owner: { login: 'example' }, fork: false, stargazers_count: 5 };
      if (url.endsWith('/languages')) return json({ TypeScript: 20 });
      if (url.includes('/users/')) return json([repo]);
      if (url.endsWith('/repos/example/app')) return json(repo);
      throw new Error('Unrequested activity endpoint was called.');
    } });
    assert.equal(snapshot.status, 'complete');
    assert.equal(snapshot.metrics.stars.value, 5);
    assert.equal(snapshot.metrics.commits.status, 'unavailable');
    assert.deepEqual(snapshot.metrics.commits.issues, ['not-requested']);
    assert.equal(calls.length, 3);
  }
});

test('profile contribution-only cards do not enumerate unrelated stars or languages', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'commits' });
  let calls = 0;
  const snapshot = await collectCard(config, { now, token: 'public-test-token', publicOnlyConfirmed: true, transport: async (url, init) => {
    assert.equal(url, 'https://api.github.com/graphql');
    calls++;
    const { variables } = JSON.parse(init.body);
    return json({ data: { user: { contributionsCollection: { startedAt: variables.from, endedAt: variables.to, totalCommitContributions: 2, totalPullRequestContributions: 0, totalIssueContributions: 0 } } } });
  } });
  assert.equal(calls, 1);
  assert.equal(snapshot.metrics.commits.value, 2);
  assert.equal(snapshot.metrics.stars.status, 'unavailable');
});

test('repository identity validation rejects dot segments before building language URLs', async () => {
  for (const full_name of ['example/.', 'example/..']) {
    const config = normalizeConfiguration({ username: 'example', show: 'languages' });
    const client = createClient({ username: 'example', transport: async () => json([{ full_name, owner: { login: 'example' }, private: false, fork: false }]) });
    await assert.rejects(publicRepositories(config, client), /identity mismatch/);
    assert.equal(client.requestCount, 1);
  }
});

test('the same commit in two selected repositories counts once per repository and forks affect languages only', async () => {
  const config = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/app,other/fork', show: 'stars,commits,prs,issues,languages,activity' });
  const snapshot = await collectCard(config, { now, transport: async url => {
    const path = new URL(url).pathname;
    const fork = path.includes('/other/fork');
    if (path.endsWith('/languages')) { assert.equal(fork, false); return json({ TypeScript: 10 }); }
    if (path.endsWith('/commits')) return json([{ sha: 'same-commit', author: { login: 'example' }, commit: { committer: { date: '2026-11-28T01:00:00Z' } } }]);
    if (path.endsWith('/pulls') || path.endsWith('/issues')) return json([]);
    return json({ full_name: fork ? 'other/fork' : 'example/app', private: false, fork, stargazers_count: 1, default_branch: 'main' });
  } });
  assert.equal(snapshot.metrics.stars.value, 2);
  assert.equal(snapshot.metrics.commits.value, 2);
  assert.equal(snapshot.metrics.activity.value.total, 2);
  assert.deepEqual(snapshot.metrics.languages.value, [{ name: 'TypeScript', bytes: 10 }]);
});

test('all 2044 nonempty section subsets render in both scopes and themes without missing data or duplicate IDs', async () => {
  const sections = ['stars', 'commits', 'prs', 'merged_prs', 'reviews', 'issues', 'languages', 'activity', 'streaks'];
  let verified = 0;
  for (const scope of ['profile', 'repositories']) for (const theme of ['github-dark', 'github-light']) for (let mask = 1; mask < 512; mask++) {
    const show = sections.filter((_, index) => mask & (1 << index));
    const config = normalizeConfiguration({ username: 'example', scope, theme, show: show.join(','), ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectCard(config, { demo: true, now, transport: () => { throw new Error('Demo must be offline.'); } });
    assert.equal(snapshot.status, 'complete');
    const svg = renderCard(config, snapshot, { demo: true });
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length);
    const height = Number(svg.match(/height="(\d+)"/)?.[1]);
    assert.ok(height > 0 && height <= 2254);
    assert.equal([...svg.matchAll(/data-date=/g)].length, show.includes('activity') ? 365 : 0);
    assert.ok(!svg.includes('NaN') && !svg.includes('undefined') && !svg.includes('Incomplete data'));
    verified++;
  }
  assert.equal(verified, 2044);
});
