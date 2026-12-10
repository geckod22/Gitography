import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfiguration } from '../src/core/config.ts';
import { renderCard } from '../src/core/render-card.ts';
import { renderLanguages } from '../src/core/render-languages.ts';
import { collectCard } from '../src/node/card-data.ts';
import { collectLanguages } from '../src/node/language-data.ts';
import { unavailableMetric, measuredMetric } from '../src/core/results.ts';
import { readActionInputs } from '../src/action/inputs.ts';

const configFor = (motion, extra = {}) => normalizeConfiguration({ username: 'example', show: 'languages', language_layout: 'donut', language_motion: motion, ...extra });

test('language motion defaults to static and validates both shared and Action inputs', () => {
  assert.equal(readActionInputs({ INPUT_USERNAME: 'example', INPUT_LANGUAGE_MOTION: ' ' }).config.languageMotion, 'static');
  for (const motion of ['orbit', 'fill']) {
    assert.equal(readActionInputs({ INPUT_USERNAME: 'example', INPUT_LANGUAGE_LAYOUT: 'donut', INPUT_LANGUAGE_MOTION: ` ${motion} ` }).config.languageMotion, motion);
    for (const layout of ['bars', 'compact', 'pie']) {
      if (motion === 'orbit') assert.throws(() => configFor(motion, { language_layout: layout }), /requires language_layout=donut/);
      else assert.equal(configFor(motion, { language_layout: layout }).languageMotion, 'fill');
    }
    assert.deepEqual(configFor(motion, { show: 'stars' }).show, ['stars']);
  }
});

test('explicit static Donut retains default output without animation markup', async () => {
  const config = normalizeConfiguration({ username: 'example', show: 'languages', language_layout: 'donut' });
  const snapshot = await collectLanguages(config, { demo: true });
  const svg = renderLanguages(config, snapshot);
  assert.equal(svg, renderLanguages(configFor('static'), snapshot));
  assert.doesNotMatch(svg, /<style|<mask|language-orbit|language-fill/);
});

for (const motion of ['orbit', 'fill']) test(`${motion} keeps byte shares and notices in both scopes and themes`, async () => {
  for (const theme of ['github-dark', 'github-light']) for (const scope of ['profile', 'repositories']) {
    const config = configFor(motion, { theme, scope, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}), title: '<Donut & test>', text: '123456' });
    const snapshot = await collectLanguages(config, { demo: true });
    snapshot.visibility = 'private-authorized';
    const svg = renderLanguages(config, snapshot, { demo: true });
    assert.match(svg, /width="580" height="402"/);
    assert.match(svg, /&lt;Donut &amp; test&gt;/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Sample data/);
    assert.match(svg, /TypeScript: 56.0%/);
    assert.match(svg, /fill="#123456"/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.match(svg, /aria-hidden="true"/);
    assert.doesNotMatch(svg, /<script|<foreignObject|<image|NaN|Infinity|shimmer/);
    if (motion === 'orbit') {
      assert.match(svg, /class="language-orbit-runner" opacity="0"/);
      assert.match(svg, /14s linear infinite/);
      assert.doesNotMatch(svg, /stroke-width="28"|A69 69|<mask/);
      if (theme === 'github-light') assert.match(svg, /stroke="#593b15"/);
    } else {
      assert.match(svg, /center shows animation progress/);
      assert.match(svg, /language-fill-chart\{mask:none\}/);
      assert.equal([...svg.matchAll(/class="language-fill-number language-fill-number-/g)].length, 101);
      assert.match(svg, /language-fill-number-50\{0%\{opacity:0\}25.00000%\{opacity:1\}25.40000%\{opacity:0\}/);
      assert.match(svg, /45%,87%\{stroke-dashoffset:0;opacity:1\}/);
      assert.match(svg, /language-fill-static-number\{animation:none;opacity:1\}/);
    }
  }
});

for (const motion of ['orbit', 'fill']) test(`${motion} handles single, tiny, zero and incomplete language data`, async () => {
  const config = configFor(motion);
  const snapshot = await collectLanguages(config, { demo: true });
  const provenance = snapshot.metrics.languages.provenance;
  for (const entries of [[{ name: 'Lua', bytes: 1 }], [{ name: 'TypeScript', bytes: 100000 }, { name: 'Python', bytes: 1 }]]) {
    snapshot.metrics.languages.value = entries;
    const svg = renderLanguages(config, snapshot);
    assert.match(svg, new RegExp(`language-${motion}`));
    assert.doesNotMatch(svg, /NaN|Infinity/);
    if (entries.length === 2) assert.match(svg, /Python: 0.0%/);
  }
  snapshot.metrics.languages.value = [];
  assert.doesNotMatch(renderLanguages(config, snapshot), /<style|<mask|>100%</);
  snapshot.metrics.languages = unavailableMetric(['rate-limited']);
  assert.doesNotMatch(renderLanguages(config, snapshot), /<style|<mask|>100%</);
  snapshot.metrics.languages = measuredMetric([{ name: 'TypeScript', bytes: 1 }], provenance, ['rate-limited']);
  assert.doesNotMatch(renderLanguages(config, snapshot), /<style|<mask|>100%</);
});

for (const motion of ['orbit', 'fill']) test(`${motion} composes with activity animations without duplicate IDs or missing references`, async () => {
  const config = configFor(motion, { show: 'stars,languages,activity,streaks', activity_style: 'constellation' });
  const snapshot = await collectCard(config, { demo: true });
  const svg = renderCard(config, snapshot, { demo: true });
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const match of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(match[1]));
  const panels = [...svg.matchAll(/<svg x="0" y="(\d+)"[^>]*height="(\d+)"/g)];
  assert.deepEqual(panels.map(match => [Number(match[1]), Number(match[2])]), [[0, 276], [288, 402], [702, 350], [1064, 276]]);
  assert.match(svg, /TypeScript: 56.0%/);
});

for (const layout of ['bars', 'compact', 'pie']) test(`Fill supports ${layout} without moving labels or changing shares`, async () => {
  for (const theme of ['github-dark', 'github-light']) for (const scope of ['profile', 'repositories']) {
    const config = configFor('fill', { language_layout: layout, theme, scope, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectLanguages(config, { demo: true });
    snapshot.visibility = 'private-authorized';
    const svg = renderLanguages(config, snapshot, { demo: true });
    assert.match(svg, /TypeScript: 56.0%/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Sample data/);
    assert.match(svg, /4.8 seconds/);
    assert.match(svg, /12s linear infinite/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.doesNotMatch(svg, /language-fill-number-|language-orbit|<script|<foreignObject|NaN|Infinity/);
    const staticConfig = { ...config, languageMotion: 'static' };
    const original = normalizeConfiguration({ username: 'example', language_layout: layout, show: 'languages', theme, scope, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    assert.equal(renderLanguages(staticConfig, snapshot), renderLanguages(original, snapshot));
    assert.equal(svg.match(/height="(\d+)"/)[1], renderLanguages(staticConfig, snapshot).match(/height="(\d+)"/)[1]);
    if (layout === 'bars') {
      assert.equal([...svg.matchAll(/class="language-fill-bar"/g)].length, 4);
      assert.match(svg, /width="297.92"/);
      assert.match(svg, /transform-origin:left center/);
      assert.doesNotMatch(svg, /<mask/);
    } else {
      assert.match(svg, /mask="url\(#language-fill-mask\)"/);
      assert.match(svg, /language-fill-chart\{mask:none\}/);
      if (layout === 'compact') assert.match(svg, /transform-origin:24px 137px/);
      else assert.match(svg, /r="42"[^>]*stroke-width="84"/);
    }
    snapshot.metrics.languages.value = [{ name: 'Lua', bytes: 1 }];
    assert.match(renderLanguages(config, snapshot), /Lua: 100.0%/);
    snapshot.metrics.languages.value = [];
    assert.doesNotMatch(renderLanguages(config, snapshot), /<style|<mask|language-fill/);
    snapshot.metrics.languages = unavailableMetric(['rate-limited']);
    assert.doesNotMatch(renderLanguages(config, snapshot), /<style|<mask|language-fill/);
  }
});

test('Fill layouts compose with unique references and preserve existing panel bounds', async () => {
  for (const layout of ['bars', 'compact', 'pie']) {
    const config = configFor('fill', { language_layout: layout, show: 'stars,languages,activity,streaks', activity_style: 'constellation' });
    const snapshot = await collectCard(config, { demo: true });
    const svg = renderCard(config, snapshot);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size);
    for (const match of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(match[1]));
    const panels = [...svg.matchAll(/<svg x="0" y="(\d+)"[^>]*height="(\d+)"/g)].map(match => [Number(match[1]), Number(match[2])]);
    const height = layout === 'bars' ? 374 : layout === 'compact' ? 302 : 402;
    assert.deepEqual(panels, [[0, 276], [288, height], [300 + height, 350], [662 + height, 276]]);
  }
});

for (const layout of ['bars', 'compact']) test(`Flow supports ${layout} without changing measured geometry or labels`, async () => {
  for (const theme of ['github-dark', 'github-light']) for (const scope of ['profile', 'repositories']) {
    const config = configFor('flow', { language_layout: layout, theme, scope, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    assert.equal(readActionInputs({ INPUT_USERNAME: 'example', INPUT_LANGUAGE_LAYOUT: layout, INPUT_LANGUAGE_MOTION: ' flow ' }).config.languageMotion, 'flow');
    const snapshot = await collectLanguages(config, { demo: true });
    const provenance = snapshot.metrics.languages.provenance;
    snapshot.visibility = 'private-authorized';
    const svg = renderLanguages(config, snapshot, { demo: true });
    const staticSvg = renderLanguages({ ...config, languageMotion: 'static' }, snapshot, { demo: true });
    assert.equal(svg.match(/height="(\d+)"/)[1], staticSvg.match(/height="(\d+)"/)[1]);
    for (const shape of staticSvg.matchAll(/<(?:rect|path)[^>]+fill="#[\da-f]+"[^>]*(?:\/>|><title>[^<]*<\/title><\/path>)/g)) assert.ok(svg.includes(shape[0]));
    assert.match(svg, /TypeScript: 56.0%/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Sample data/);
    assert.match(svg, /language-flow-light" opacity="0" aria-hidden="true" pointer-events="none"/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.match(svg, /dur="8s"/);
    assert.equal([...svg.matchAll(/<title>TypeScript:/g)].length, [...staticSvg.matchAll(/<title>TypeScript:/g)].length);
    assert.doesNotMatch(svg, /<script|<foreignObject|<mask|NaN|Infinity|language-fill-number/);
    if (theme === 'github-light') assert.match(svg, /stop-color="#172554"/);
    snapshot.metrics.languages.value = [{ name: 'Lua', bytes: 1 }];
    assert.match(renderLanguages(config, snapshot), /Lua: 100.0%/);
    snapshot.metrics.languages.value = [{ name: 'TypeScript', bytes: 100000 }, { name: 'Python', bytes: 1 }];
    assert.match(renderLanguages(config, snapshot), /Python: 0.0%/);
    snapshot.metrics.languages.value = [];
    assert.doesNotMatch(renderLanguages(config, snapshot), /language-flow|<style|<defs/);
    snapshot.metrics.languages = unavailableMetric(['rate-limited']);
    assert.doesNotMatch(renderLanguages(config, snapshot), /language-flow|<style|<defs/);
    snapshot.metrics.languages = measuredMetric([{ name: 'Lua', bytes: 1 }], provenance, ['rate-limited']);
    assert.doesNotMatch(renderLanguages(config, snapshot), /language-flow|<style|<defs/);
  }
});

test('Flow rejects circular layouts and composes safely with animated activity', async () => {
  for (const layout of ['donut', 'pie']) assert.throws(() => configFor('flow', { language_layout: layout }), /Flow requires/);
  for (const layout of ['bars', 'compact']) {
    const config = configFor('flow', { language_layout: layout, show: 'stars,languages,activity', activity_style: 'constellation' });
    const snapshot = await collectCard(config, { demo: true });
    const svg = renderCard(config, snapshot);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size);
    for (const match of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(match[1]));
    assert.match(svg, /8-second loop/);
  }
});
