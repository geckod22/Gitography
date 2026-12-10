import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateLanguages, languageShares } from '../src/core/languages.ts';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectLanguages } from '../src/node/language-data.ts';
import { renderLanguages } from '../src/core/render-languages.ts';
import { unavailableMetric } from '../src/core/results.ts';
import { fixtureTransport } from './helpers/fixture-transport.mjs';
import { renderCard } from '../src/core/render-card.ts';
import { collectCard } from '../src/node/card-data.ts';
import { readActionInputs } from '../src/action/inputs.ts';

test('language layout selection reaches the renderer through shared and Action inputs', () => {
  assert.equal(normalizeConfiguration({ username: 'example', language_layout: ' compact ' }).languageLayout, 'compact');
  assert.equal(readActionInputs({ INPUT_USERNAME: 'example', INPUT_LANGUAGE_LAYOUT: ' compact ' }).config.languageLayout, 'compact');
  assert.equal(readActionInputs({ INPUT_USERNAME: 'example', INPUT_LANGUAGE_LAYOUT: ' ' }).config.languageLayout, 'bars');
  assert.equal(normalizeConfiguration({ username: 'example', language_layout: 'donut' }).languageLayout, 'donut');
  assert.equal(readActionInputs({ INPUT_USERNAME: 'example', INPUT_LANGUAGE_LAYOUT: ' donut ' }).config.languageLayout, 'donut');
  assert.equal(normalizeConfiguration({ username: 'example', language_layout: 'pie' }).languageLayout, 'pie');
  assert.equal(readActionInputs({ INPUT_USERNAME: 'example', INPUT_LANGUAGE_LAYOUT: ' pie ' }).config.languageLayout, 'pie');
});

test('omitting language layout retains exactly the explicit bars output', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'languages' });
  const snapshot = await collectLanguages(config, { demo: true });
  const explicit = normalizeConfiguration({ username: 'example', show: 'languages', language_layout: 'bars' });
  assert.equal(renderLanguages(config, snapshot), renderLanguages(explicit, snapshot));
});

test('alternative language layouts preserve shares, descriptions, private notices and composed bounds', async () => {
  for (const layout of ['compact', 'donut', 'pie']) for (const theme of ['github-dark', 'github-light']) {
    const config = normalizeConfiguration({ username: 'example', show: 'stars,languages,issues', language_layout: layout, theme });
    const snapshot = await collectCard(config, { demo: true });
    snapshot.visibility = 'private-authorized';
    const svg = renderCard(config, snapshot, { demo: true });
    assert.match(svg, /TypeScript: 56.0%/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Sample data/);
    const panels = [...svg.matchAll(/<svg x="0" y="(\d+)"[^>]*height="(\d+)"/g)];
    const height = layout === 'compact' ? 302 : 402;
    assert.deepEqual(panels.map(m => [Number(m[1]), Number(m[2])]), [[0, 276], [288, height], [300 + height, 276]]);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    assert.doesNotMatch(svg, /<script|<foreignObject|NaN|Infinity/);
  }
});

for (const layout of ['donut', 'pie']) test(`${layout} sectors preserve byte ratios and handle full circles, tiny shares and missing data`, async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'languages', language_layout: layout, accent: '123456' });
  const snapshot = await collectLanguages(config, { demo: true });
  snapshot.metrics.languages.value = [{ name: 'Unknown <language> with a very long name', bytes: 1 }];
  const single = renderLanguages(config, snapshot);
  assert.match(single, /^<svg[^>]*height="402"/);
  assert.match(single, /M142 143A83 83 0 1 1 142 309A83 83 0 1 1 142 143Z/);
  if (layout === 'pie') assert.doesNotMatch(single, /A55 55|>100%</);
  assert.match(single, /fill="#123456" fill-rule="evenodd"/);
  assert.match(single, /Unknown &lt;language&gt; with a very long name: 100.0%/);
  assert.doesNotMatch(single, /<language>/);
  snapshot.metrics.languages.value = [{ name: 'TypeScript', bytes: 3 }, { name: 'Python', bytes: 1 }];
  const split = renderLanguages(config, snapshot);
  const sectors = [...split.matchAll(/<path d="([^"]+)"[^>]*fill-rule="evenodd"/g)];
  assert.equal(sectors.length, 2);
  if (layout === 'pie') {
    assert.ok(sectors.every(sector => sector[1].startsWith('M142 226L')));
    assert.doesNotMatch(split, /A55 55|>100%</);
  }
  const firstArc = sectors[0][1].match(/A83 83 0 (\d) 1 ([\d.e+-]+) ([\d.e+-]+)/);
  assert.equal(firstArc[1], '1');
  assert.ok(Math.abs(Number(firstArc[2]) - 59) < 1e-10);
  assert.ok(Math.abs(Number(firstArc[3]) - 226) < 1e-10);
  snapshot.metrics.languages.value = [{ name: 'TypeScript', bytes: 100000 }, { name: 'Python', bytes: 1 }];
  const tiny = renderLanguages(config, snapshot);
  assert.equal([...tiny.matchAll(/fill-rule="evenodd"/g)].length, 2);
  assert.match(tiny, /Python: 0.0%/);
  assert.doesNotMatch(tiny, /NaN|Infinity|stroke-width/);
  snapshot.metrics.languages.value = Array.from({ length: 9 }, (_, i) => ({ name: `Language ${i}`, bytes: 1 }));
  const grouped = renderLanguages(config, snapshot);
  assert.equal([...grouped.matchAll(/fill-rule="evenodd"/g)].length, 6);
  assert.match(grouped, /Other: 44.5%/);
  snapshot.metrics.languages.value = [];
  const empty = renderLanguages(config, snapshot);
  assert.match(empty, /No language bytes after filters/);
  assert.doesNotMatch(empty, /fill-rule="evenodd"|100%/);
  snapshot.metrics.languages = unavailableMetric(['rate-limited']);
  const failed = renderLanguages(config, snapshot);
  assert.match(failed, /Language percentages unavailable/);
  assert.doesNotMatch(failed, /fill-rule="evenodd"|100%/);
});

test('compact languages handle single, tiny, grouped and unavailable distributions', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'languages', language_layout: 'compact', accent: '123456' });
  const snapshot = await collectLanguages(config, { demo: true });
  for (const entries of [
    [{ name: 'Unknown <language> with a very long name', bytes: 1 }],
    [{ name: 'TypeScript', bytes: 100000 }, { name: 'Python', bytes: 1 }],
    Array.from({ length: 8 }, (_, i) => ({ name: `Language ${i}`, bytes: 1 })),
    [],
  ]) {
    snapshot.metrics.languages.value = entries;
    const svg = renderLanguages(config, snapshot);
    for (const share of languageShares(entries)) assert.ok(svg.includes(`${share.percentage.toFixed(1)}%`));
    assert.doesNotMatch(svg, /NaN|Infinity|<language>/);
    if (entries.length === 1) {
      assert.match(svg, /fill="#123456"/);
      assert.match(svg, /Unknown &lt;language&gt; with a very long name: 100.0%/);
    }
    if (!entries.length) assert.match(svg, /No language bytes after filters/);
  }
  snapshot.metrics.languages = unavailableMetric(['rate-limited']);
  const svg = renderLanguages(config, snapshot);
  assert.match(svg, /Language percentages unavailable/);
  assert.doesNotMatch(svg, /transform="translate\(24 137\)"|0.0%/);
});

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
