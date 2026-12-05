import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { createClient } from '../src/core/github-client.ts';
import { publicRepositories } from '../src/core/public-repositories.ts';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectPublicOverview } from '../src/node/overview-data.ts';
import { collectLanguages } from '../src/node/language-data.ts';
import { collectCalendar } from '../src/node/calendar-data.ts';

const json = (value, headers = {}, status = 200) => new Response(JSON.stringify(value), { headers, status });
const profile = normalizeConfiguration({ username: 'example' });
const repository = { full_name: 'example/app', owner: { login: 'example' }, private: false, fork: false, default_branch: 'main', stargazers_count: 9 };

test('all public cards exclude repositories before any request and share activity semantics', async () => {
  const base = { username: 'example', scope: 'repositories', repositories: 'example/app,example/excluded', exclude_repos: 'example/excluded', exclude_languages: 'Python' };
  const calls = [];
  const now = () => new Date('2026-11-28T12:00:00Z');
  const transport = async (url, init) => {
    calls.push(url);
    assert.equal(init.headers.has('authorization'), false);
    assert.ok(!url.includes('excluded'));
    const path = new URL(url).pathname;
    if (path.endsWith('/languages')) return json({ TypeScript: 10, Python: 90 });
    if (path.endsWith('/commits')) return json([{ sha: 'same-sha', author: { login: 'example' }, commit: { committer: { date: '2026-11-28T10:00:00Z' } } }]);
    if (path.endsWith('/pulls')) return json([{ number: 1, user: { login: 'example' }, created_at: '2026-11-28T11:00:00Z' }]);
    if (path.endsWith('/issues')) return json([{ number: 1, user: { login: 'example' }, created_at: '2026-11-28T11:00:00Z', pull_request: {} }]);
    return json(repository);
  };
  const options = { transport, now };
  const overview = await collectPublicOverview(normalizeConfiguration(base), options);
  const calendar = await collectCalendar(normalizeConfiguration({ ...base, show: 'activity' }), options);
  const languages = await collectLanguages(normalizeConfiguration({ ...base, show: 'languages' }), options);
  assert.equal(overview.metrics.stars.value, 9);
  assert.equal(overview.metrics.commits.value, 1);
  assert.equal(overview.metrics.prs.value, 1);
  assert.equal(overview.metrics.issues.value, 0);
  assert.equal(calendar.metrics.activity.value.total, 2);
  assert.deepEqual(languages.metrics.languages.value, [{ name: 'TypeScript', bytes: 10 }]);
  assert.ok(calls.length > 0);
});

test('repository pagination rejects skipped, repeated, credentialed, external, and ambiguous pages', async () => {
  for (const next of [
    'https://api.github.com/user/123/repos?page=3',
    'https://api.github.com/user/123/repos?page=1',
    'https://secret@api.github.com/user/123/repos?page=2',
    'https://example.com/repos?page=2',
    'https://api.github.com/user/123/repos?page=2&page=3',
  ]) {
    let calls = 0;
    const client = createClient({ username: 'example', transport: async () => { calls++; return json([repository], { link: `<${next}>; rel="next"` }); } });
    await assert.rejects(publicRepositories(profile, client), /pagination/);
    assert.equal(calls, 1);
  }
});

test('profile pagination retains filters and fails at the cap before reporting totals', async () => {
  const client = createClient({ username: 'example', transport: async url => {
    const query = new URL(url).searchParams;
    const page = Number(query.get('page'));
    assert.equal(query.get('type'), 'owner');
    assert.equal(query.get('per_page'), '100');
    return json([{ ...repository, full_name: `example/app${page}` }], { link: `<https://api.github.com/user/123/repos?page=${page + 1}&type=all>; rel="next"` });
  } });
  await assert.rejects(publicRepositories(profile, client), /pagination limit/);
  assert.equal(client.requestCount, 10);
});

test('duplicate forks are rejected before the language fork filter can hide malformed coverage', async () => {
  const client = createClient({ username: 'example', transport: async () => json([{ ...repository, fork: true }, { ...repository, fork: true }]) });
  await assert.rejects(publicRepositories(profile, client), /Duplicate/);
});

test('transport errors, quota responses, invalid JSON and body failures never expose upstream secrets', async () => {
  const secret = 'synthetic-secret';
  for (const transport of [
    async () => { throw new Error(secret); },
    async () => json({ message: secret }, {}, 429),
    async () => new Response(secret),
    async () => ({ ok: true, status: 200, headers: new Headers(), json: async () => { throw new Error(secret); } }),
  ]) {
    const client = createClient({ username: 'example', token: secret, transport });
    await assert.rejects(client.request('https://api.github.com/graphql'), error => !error.message.includes(secret));
    assert.equal(client.requestCount, 1);
  }
});

test('transport timeout aborts an outstanding request without publishing transport details', async () => {
  const client = createClient({ username: 'example', timeoutMs: 5, transport: async (_url, init) => {
    await delay(1000, undefined, { signal: init.signal });
    throw new Error('Unexpected completion.');
  } });
  await assert.rejects(client.request('https://api.github.com/repos/example/app'), /timed out/);
});

test('unsafe request URLs and malformed next headers cannot silently complete collection', async () => {
  let calls = 0;
  const client = createClient({ username: 'example', transport: async () => { calls++; return json([], { link: 'broken; rel="next"' }); } });
  await assert.rejects(client.request('https://secret@api.github.com/repos/example/app'), /unsafe/);
  assert.equal(calls, 0);
  await assert.rejects(client.request('https://api.github.com/repos/example/app'), /pagination header/);
});
