import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfiguration } from '../src/core/config.ts';
import { renderLanguages } from '../src/core/render-languages.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectLanguages } from '../src/node/language-data.ts';
import { collectCard } from '../src/node/card-data.ts';
import { measuredMetric, unavailableMetric } from '../src/core/results.ts';
import { readActionInputs } from '../src/action/inputs.ts';

const configFor = (layout, extra = {}) => normalizeConfiguration({ username: 'example', show: 'languages', language_layout: layout, ...extra });
test('world layouts accept only static or animated motion through shared and Action inputs', () => {
  for (const layout of ['planetary', 'ribbons']) {
    assert.equal(configFor(layout).languageMotion, 'static');
    assert.equal(readActionInputs({ INPUT_USERNAME: 'example', INPUT_LANGUAGE_LAYOUT: layout, INPUT_LANGUAGE_MOTION: ' animated ' }).config.languageMotion, 'animated');
    assert.deepEqual(configFor(layout, { show: 'stars', language_motion: 'animated' }).show, ['stars']);
    for (const motion of ['fill', 'orbit', 'flow']) assert.throws(() => configFor(layout, { language_motion: motion }));
  }
  for (const layout of ['bars', 'compact', 'donut', 'pie']) assert.throws(() => configFor(layout, { language_motion: 'animated' }), /Animated language motion requires/);
});

for (const layout of ['planetary', 'ribbons']) test(`${layout} preserves byte shares, bounds, notices and accessible names`, async () => {
  for (const theme of ['github-dark', 'github-light']) for (const scope of ['profile', 'repositories']) for (const motion of ['static', 'animated']) {
    const config = configFor(layout, { theme, scope, ...(scope === 'repositories' ? { repositories: 'example/app' } : {}), language_motion: motion, title: '<World & title>', accent: '123456' });
    const snapshot = await collectLanguages(config, { demo: true });
    snapshot.visibility = 'private-authorized';
    const svg = renderLanguages(config, snapshot, { demo: true });
    assert.match(svg, /width="580" height="500"/);
    assert.match(svg, /TypeScript: 56.0%/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Sample data/);
    assert.match(svg, /&lt;World &amp; title&gt;/);
    assert.doesNotMatch(svg, /<script|<foreignObject|<image|NaN|Infinity|<mask|language-fill|language-orbit-runner/);
    if (motion === 'static') assert.doesNotMatch(svg, /<style|<animate|animation:/);
    else assert.match(svg, /prefers-reduced-motion:reduce/);
    const bytes = snapshot.metrics.languages.value.reduce((sum, item) => sum + item.bytes, 0);
    if (layout === 'planetary') {
      assert.match(svg, /fill="#123456"/);
      const planets = [...svg.matchAll(/data-planet-bytes="([\d.]+)" data-orbit-radius="([\d.]+)"><title>[^<]+<\/title><circle cx="([\d.e+-]+)" cy="([\d.e+-]+)" r="([\d.e+-]+)"/g)];
      assert.equal(planets.length, 4);
      for (const planet of planets) {
        const radius = Number(planet[5]);
        assert.ok(Math.abs(radius ** 2 / 729 - Number(planet[1]) / bytes) < 1e-12);
        assert.ok(Number(planet[2]) + radius <= 126);
      }
    } else {
      const bands = [...svg.matchAll(/data-ribbon-bytes="([\d.]+)" data-ribbon-top="([\d.]+)" data-ribbon-bottom="([\d.]+)"/g)];
      assert.equal(bands.length, 4);
      assert.equal(Number(bands[0][2]), 151);
      assert.equal(Number(bands.at(-1)[3]), 305);
      for (const band of bands) assert.ok(Math.abs((Number(band[3]) - Number(band[2])) / 154 - Number(band[1]) / bytes) < 1e-12);
      if (motion === 'animated') {
        assert.match(svg, /language-ribbons-still" display="none"/);
        assert.match(svg, /keyTimes="0;.25;.5;.75;1"/);
      }
    }
  }
});

for (const layout of ['planetary', 'ribbons']) test(`${layout} handles single, tiny, Other, empty and incomplete data`, async () => {
  const config = configFor(layout, { language_motion: 'animated' });
  const snapshot = await collectLanguages(config, { demo: true });
  const provenance = snapshot.metrics.languages.provenance;
  for (const entries of [[{ name: '<Unknown language> with a very long name', bytes: 1 }], [{ name: 'TypeScript', bytes: 100000 }, { name: 'Python', bytes: 1 }], Array.from({ length: 10 }, (_, index) => ({ name: `Language ${index}`, bytes: 1 }))]) {
    snapshot.metrics.languages.value = entries;
    const svg = renderLanguages(config, snapshot);
    assert.doesNotMatch(svg, /NaN|Infinity|<Unknown/);
    if (entries.length === 1) assert.match(svg, /&lt;Unknown language&gt; with a very long name: 100.0%/);
    if (entries.length === 2) assert.match(svg, /Python: 0.0%/);
    if (entries.length === 10) assert.match(svg, /Other: 50.0%/);
  }
  snapshot.metrics.languages.value = [];
  assert.match(renderLanguages(config, snapshot), /height="260"/);
  assert.doesNotMatch(renderLanguages(config, snapshot), /data-planet|data-ribbon|<animate|<style/);
  snapshot.metrics.languages = unavailableMetric(['rate-limited']);
  assert.doesNotMatch(renderLanguages(config, snapshot), /data-planet|data-ribbon|<animate|<style/);
  snapshot.metrics.languages = measuredMetric([{ name: 'Lua', bytes: 1 }], provenance, ['rate-limited']);
  assert.doesNotMatch(renderLanguages(config, snapshot), /data-planet|data-ribbon|<animate|<style/);
});

test('world layouts compose with animated activity and preserve unique IDs and panel offsets', async () => {
  for (const layout of ['planetary', 'ribbons']) {
    const config = configFor(layout, { show: 'stars,languages,commits,activity,prs,streaks,issues', language_motion: 'animated', activity_style: 'constellation' });
    const snapshot = await collectCard(config, { demo: true });
    const svg = renderCard(config, snapshot);
    assert.match(svg, /^<svg[^>]*height="2302"/);
    const panels = [...svg.matchAll(/<svg x="0" y="(\d+)"[^>]*height="(\d+)"/g)].map(match => [Number(match[1]), Number(match[2])]);
    assert.deepEqual(panels, [[0, 276], [288, 500], [800, 276], [1088, 350], [1450, 276], [1738, 276], [2026, 276]]);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size);
    assert.match(svg, /TypeScript: 56.0%/);
  }
});
