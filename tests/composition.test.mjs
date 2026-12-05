import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfiguration } from '../src/core/config.ts';
import { renderCard } from '../src/core/render-card.ts';
import { renderOverview } from '../src/core/render.ts';
import { renderLanguages } from '../src/core/render-languages.ts';
import { renderCalendar } from '../src/core/render-calendar.ts';
import { collectCard } from '../src/node/card-data.ts';
import { unavailableMetric } from '../src/core/results.ts';

const now = () => new Date('2026-11-28T12:00:00Z');
const json = value => new Response(JSON.stringify(value));
const all = 'stars,commits,prs,issues,languages,activity';

test('all sections share one SVG with unique accessible IDs and nonoverlapping bounds', async () => {
  const config = normalizeConfiguration({ username: 'example', show: all, title: '<script> & "title"' });
  const snapshot = await collectCard(config, { demo: true, now, transport: () => { throw new Error('Demo attempted network access.'); } });
  assert.equal(snapshot.status, 'complete');
  const svg = renderCard(config, snapshot, { demo: true });
  assert.match(svg, /^<svg[^>]*height="1024"/);
  const panels = [...svg.matchAll(/<svg x="0" y="(\d+)"[^>]*height="(\d+)"/g)];
  assert.equal(panels.length, 3);
  assert.deepEqual(panels.map(match => Number(match[1])), [0, 288, 674]);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of svg.matchAll(/aria-labelledby="([^"]+)"/g)) for (const id of match[1].split(' ')) assert.ok(ids.includes(id));
  assert.ok(!svg.includes('<script>'));
  assert.match(svg, /&lt;script&gt; &amp; &quot;title&quot;/);
  const description = svg.match(/<desc id="description">([^<]+)<\/desc>/)?.[1];
  assert.match(description, /Stars: 1284/);
  assert.match(description, /TypeScript: 56.0%/);
  assert.match(description, /1306 contributions/);
  assert.equal([...svg.matchAll(/data-date=/g)].length, 365);
  assert.equal([...svg.matchAll(/>Sample data</g)].length, 2);
});

test('interleaved show order preserves separate overview runs without duplicating metrics', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'activity,prs,languages,stars,commits' });
  const svg = renderCard(config, await collectCard(config, { demo: true, now }));
  const headings = [...svg.matchAll(/<title id="section-\d+-title">([^<]+)<\/title>/g)].map(match => match[1]);
  assert.deepEqual(headings, ['Activity calendar', 'GitHub profile', 'Repository languages', 'GitHub profile']);
  assert.ok(svg.indexOf('>Pull requests<') < svg.indexOf('>Repository languages<'));
  assert.ok(svg.indexOf('>Repository languages<') < svg.indexOf('>Stars<'));
  assert.ok(svg.indexOf('>Stars<') < svg.indexOf('>Commits<'));
  assert.equal([...svg.matchAll(/>Stars</g)].length, 1);
});

test('maximum current panel count and language rows stay within documented dimensions', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'stars,languages,commits,activity,prs,issues', theme: 'github-light' });
  const snapshot = await collectCard(config, { demo: true, now });
  snapshot.metrics.languages.value = Array.from({ length: 7 }, (_, i) => ({ name: `Language ${i}`, bytes: 10 }));
  const svg = renderCard(config, snapshot);
  assert.match(svg, /^<svg[^>]*height="1678"/);
  const panels = [...svg.matchAll(/<svg x="0" y="(\d+)"[^>]*height="(\d+)"/g)];
  assert.equal(panels.length, 5);
  assert.equal(Number(panels.at(-1)[1]) + Number(panels.at(-1)[2]), 1678);
  for (let i = 1; i < panels.length; i++) assert.equal(Number(panels[i][1]) - Number(panels[i - 1][1]) - Number(panels[i - 1][2]), 12);
});

test('standalone configurations retain their original renderer output', async () => {
  for (const [show, renderer] of [['stars,issues', renderOverview], ['languages', renderLanguages], ['activity', renderCalendar]]) {
    const config = normalizeConfiguration({ username: 'example', show });
    const snapshot = await collectCard(config, { demo: true, now });
    assert.equal(renderCard(config, snapshot, { demo: true }), renderer(config, snapshot, { demo: true }));
  }
});

test('incomplete sections keep their unavailable states inside a composition', async () => {
  const config = normalizeConfiguration({ username: 'example', show: all });
  const snapshot = await collectCard(config, { demo: true, now });
  snapshot.metrics.languages = unavailableMetric(['rate-limited']);
  snapshot.metrics.activity = unavailableMetric(['pagination-limit']);
  const svg = renderCard(config, snapshot);
  assert.match(svg, /Language percentages unavailable/);
  assert.match(svg, /Calendar unavailable/);
  assert.ok(!svg.includes('data-date='));
  assert.match(svg, />Stars</);
  assert.throws(() => renderCard({ ...config, scope: 'repositories' }, snapshot), /match/);
});

test('repository composition reuses activity for overview and calendar and excludes repositories everywhere', async () => {
  const config = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/app,example/excluded', exclude_repos: 'example/excluded', exclude_languages: 'Python', show: all });
  const calls = [];
  const transport = async (url, init) => {
    assert.ok(!url.includes('excluded'));
    assert.equal(init.headers.has('authorization'), false);
    calls.push(new URL(url).pathname);
    if (url.includes('/languages')) return json({ TypeScript: 10, Python: 90 });
    if (url.includes('/commits?')) return json([{ sha: 'commit', author: { login: 'example' }, commit: { committer: { date: '2026-11-28T10:00:00Z' } } }]);
    if (url.includes('/pulls?') || url.includes('/issues?')) return json([]);
    return json({ full_name: 'example/app', private: false, default_branch: 'main', stargazers_count: 3, fork: false });
  };
  const snapshot = await collectCard(config, { transport, now, token: 'unused-private-token' });
  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.metrics.commits.value, 1);
  assert.equal(snapshot.metrics.activity.value.total, 1);
  assert.equal(calls.filter(path => path.endsWith('/commits')).length, 1);
  assert.equal(calls.filter(path => path.endsWith('/pulls')).length, 1);
  assert.deepEqual(snapshot.metrics.languages.value, [{ name: 'TypeScript', bytes: 10 }]);
  assert.ok(!JSON.stringify(snapshot).includes('unused-private-token'));
});

test('profile composition uses one period across sources even when assembly crosses midnight', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'commits,languages,activity' });
  const started = new Date('2026-11-28T23:59:59Z');
  let ticks = 0;
  const transport = async (url, init) => {
    if (url.endsWith('/graphql')) {
      assert.equal(init.headers.get('authorization'), 'Bearer public-test-token');
      const { variables } = JSON.parse(init.body);
      assert.equal(variables.to, started.toISOString());
      const days = Array.from({ length: 365 }, (_, i) => ({ date: new Date(Date.parse(variables.from) + i * 86400000).toISOString().slice(0, 10), contributionCount: 0 }));
      return json({ data: { user: { contributionsCollection: { startedAt: variables.from, endedAt: variables.to, totalCommitContributions: 4, totalIssueContributions: 0, totalPullRequestContributions: 0, contributionCalendar: { totalContributions: 0, weeks: [{ contributionDays: days }] } } } } });
    }
    if (url.endsWith('/languages')) return json({ TypeScript: 10 });
    return json([{ full_name: 'example/app', owner: { login: 'example' }, private: false, fork: false, stargazers_count: 0 }]);
  };
  const snapshot = await collectCard(config, { token: 'public-test-token', publicOnlyConfirmed: true, transport, now: () => ticks++ ? new Date('2026-11-29T00:01:00Z') : started });
  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.period.to, started.toISOString());
  assert.equal(snapshot.period.dates.at(-1), '2026-11-28');
  assert.equal(snapshot.collectedAt, '2026-11-29T00:01:00.000Z');
});

test('profile compositions reject missing credential confirmation before any requests', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'languages,activity' });
  let calls = 0;
  await assert.rejects(collectCard(config, { now, token: 'unconfirmed', transport: async () => { calls++; return json([]); } }), /confirmation/);
  assert.equal(calls, 0);
});

test('a failed section rejects the whole composition rather than dropping the section', async () => {
  const config = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/app', show: 'languages,activity' });
  await assert.rejects(collectCard(config, { now, transport: async url => {
    if (url.endsWith('/languages')) return new Response('{}', { status: 429 });
    return json({ full_name: 'example/app', private: false, fork: false });
  } }), /HTTP 429/);
});
