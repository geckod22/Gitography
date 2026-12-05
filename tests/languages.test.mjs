import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateLanguages, languageShares } from '../src/core/languages.ts';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectLanguages } from '../src/node/language-data.ts';
import { renderLanguages } from '../src/core/render-languages.ts';
import { unavailableMetric } from '../src/core/results.ts';
import { fixtureTransport } from './helpers/fixture-transport.mjs';

test('languages aggregate bytes and exclusions change the denominator', () => {
  const bytes = aggregateLanguages([[{ name: 'TypeScript', bytes: 10 }, { name: 'Python', bytes: 20 }], [{ name: 'typescript', bytes: 10 }]], ['PYTHON']);
  assert.deepEqual(bytes, [{ name: 'TypeScript', bytes: 20 }]);
  assert.deepEqual(languageShares(bytes), [{ name: 'TypeScript', bytes: 20, percentage: 100 }]);
  assert.throws(() => aggregateLanguages([[{ name: 'Lua', bytes: -1 }]]));
});
test('display shares round to 100 percent and preserve hidden language bytes in Other', () => {
  const entries = Array.from({ length: 9 }, (_, i) => ({ name: `Language ${i}`, bytes: 10 }));
  const result = languageShares(entries);
  assert.equal(result.length, 6);
  assert.equal(result.at(-1).name, 'Other');
  assert.equal(result.at(-1).bytes, 40);
  assert.equal(Math.round(result.reduce((sum, item) => sum + item.percentage, 0) * 10), 1000);
  assert.deepEqual(languageShares([{ name: 'Lua', bytes: 0 }]), []);
});
test('public collection excludes forks and selected repository exclusions before language requests', async () => {
  const config = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/a,example/fork,example/excluded', exclude_repos: 'example/excluded', show: 'languages' });
  const calls = [];
  const transport = async url => {
    calls.push(url);
    return new Response(JSON.stringify(url.endsWith('/languages') ? { TypeScript: 10 } : { full_name: url.includes('/fork') ? 'example/fork' : 'example/a', private: false, fork: url.includes('/fork') }));
  };
  const snapshot = await collectLanguages(config, { transport });
  assert.equal(calls.length, 3);
  assert.ok(calls.every(url => !url.includes('excluded') && !url.includes('/fork/languages')));
  assert.deepEqual(snapshot.metrics.languages.value, [{ name: 'TypeScript', bytes: 10 }]);
});
test('language API failures and private records fail rather than reporting complete zeros', async () => {
  const config = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/a', show: 'languages' });
  await assert.rejects(collectLanguages(config, { transport: async () => new Response('{}', { status: 403 }) }));
  await assert.rejects(collectLanguages(config, { transport: async () => new Response(JSON.stringify({ full_name: 'example/a', private: true, fork: false })) }));
});

test('profile language collection follows numeric repository pagination without credentials', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'languages' });
  const replay = fixtureTransport('public-pagination');
  const snapshot = await collectLanguages(config, { transport: async (url, init) => {
    assert.equal(init.headers.has('authorization'), false);
    return replay.transport(url, init);
  } });
  replay.assertExhausted();
  assert.deepEqual(snapshot.metrics.languages.value, [{ name: 'TypeScript', bytes: 300 }, { name: 'C++', bytes: 100 }]);
});
test('language renderer escapes input and handles empty and unavailable data distinctly', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'languages', title: '<test & title>', exclude_languages: 'TypeScript,Python,JavaScript,CSS' });
  const snapshot = await collectLanguages(config, { demo: true });
  const svg = renderLanguages(config, snapshot, { demo: true });
  assert.match(svg, /No language bytes after filters/);
  assert.match(svg, /&lt;test &amp; title&gt;/);
  snapshot.metrics.languages = unavailableMetric(['rate-limited']);
  const failed = renderLanguages(config, snapshot);
  assert.match(failed, /percentages unavailable/i);
  assert.ok(!failed.includes('0.0%'));
});
