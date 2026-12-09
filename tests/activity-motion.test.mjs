import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfiguration } from '../src/core/config.ts';
import { readActionInputs } from '../src/action/inputs.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectCard } from '../src/node/card-data.ts';
import { calendarValue, measuredMetric, unavailableMetric } from '../src/core/results.ts';

const now = () => new Date('2024-03-01T12:00:00Z');
const pulse = (options = {}) => normalizeConfiguration({ username: 'example', show: 'activity', activity_style: 'pulse', ...options });

test('Action motion inputs share strict schema validation and restore blank defaults', () => {
  const { config } = readActionInputs({ INPUT_USERNAME: 'example', INPUT_ACTIVITY_STYLE: ' pulse ', INPUT_ACTIVITY_MOTION: ' static ' });
  assert.equal(config.activityStyle, 'pulse');
  assert.equal(config.activityMotion, 'static');
  const blank = readActionInputs({ INPUT_USERNAME: 'example', INPUT_ACTIVITY_STYLE: ' ', INPUT_ACTIVITY_MOTION: '' }).config;
  assert.equal(blank.activityStyle, 'calendar');
  assert.equal(blank.activityMotion, 'animated');
  assert.throws(() => readActionInputs({ INPUT_USERNAME: 'example', INPUT_ACTIVITY_MOTION: 'no' }), /activity_motion/);
});

test('pulse preserves dates, values, scope, private notices and geometry in both themes and scopes', async () => {
  for (const scope of ['profile', 'repositories']) for (const theme of ['github-dark', 'github-light']) {
    const config = pulse({ scope, theme, title: '<title>&', ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectCard(config, { demo: true, now });
    snapshot.visibility = 'private-authorized';
    const svg = renderCard(config, snapshot, { demo: true });
    const calendar = renderCard({ ...config, activityStyle: 'calendar' }, snapshot, { demo: true });
    assert.deepEqual([...svg.matchAll(/<rect data-date=[\s\S]*?<\/rect>/g)].map(match => match[0]), [...calendar.matchAll(/<rect data-date=[\s\S]*?<\/rect>/g)].map(match => match[0]));
    assert.equal([...svg.matchAll(/data-date=/g)].length, 365);
    assert.match(svg, /2024-02-29/);
    assert.match(svg, /width="580" height="350"/);
    assert.match(svg, /Today is partial/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Fictional sample data/);
    assert.match(svg, /&lt;title&gt;&amp;/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.match(svg, /class="gitography-pulse-motion" aria-hidden="true"/);
    assert.ok(!/<script|<foreignObject|href=|NaN|undefined/.test(svg));
    assert.match(svg, scope === 'profile' ? /contributions/ : /repository events/);
    assert.equal(svg.match(/<desc.*?<\/desc>/)?.[0].includes(String(snapshot.metrics.activity.value.total)), true);
  }
});

test('static pulse contains the complete heatmap without any animation layer or stylesheet', async () => {
  const config = pulse({ activity_motion: 'static' });
  const snapshot = await collectCard(config, { demo: true, now });
  const svg = renderCard(config, snapshot);
  assert.match(svg, /Activity pulse/);
  assert.equal([...svg.matchAll(/data-date=/g)].length, 365);
  assert.ok(!svg.includes('<style>') && !svg.includes('class="gitography-pulse'));
  const original = normalizeConfiguration({ username: 'example', show: 'activity' });
  assert.equal(renderCard(original, snapshot), renderCard({ ...original, activityMotion: 'static' }, snapshot));
});

test('zero, single-day and high activity remain finite; incomplete data never becomes an empty pulse', async () => {
  const config = pulse();
  const snapshot = await collectCard(config, { demo: true, now });
  for (const counts of [Array(365).fill(0), Array.from({ length: 365 }, (_, index) => index === 364 ? 1_000_000 : 0)]) {
    snapshot.metrics.activity = measuredMetric(calendarValue(snapshot.period, Object.fromEntries(snapshot.period.dates.map((date, index) => [date, counts[index]]))), { source: 'graphql', observedAt: now().toISOString() });
    const svg = renderCard(config, snapshot);
    assert.equal([...svg.matchAll(/class="gitography-pulse-day"/g)].length, counts.at(-1) ? 2 : 0);
    assert.ok(!svg.includes('NaN') && !svg.includes('Infinity'));
    assert.match(svg, counts.at(-1) ? /1,000,000 contributions/ : /0 contributions/);
  }
  for (const status of ['partial', 'unavailable']) {
    snapshot.metrics.activity = status === 'partial' ? { ...snapshot.metrics.activity, status, issues: ['pagination-limit'] } : unavailableMetric(['rate-limited']);
    const svg = renderCard(config, snapshot);
    assert.match(svg, /Calendar unavailable/);
    assert.ok(!svg.includes('data-date=') && !svg.includes('<style>'));
  }
});

test('pulse composes in requested order without duplicate IDs or changed panel dimensions', async () => {
  const config = pulse({ show: 'languages,activity,stars' });
  const svg = renderCard(config, await collectCard(config, { demo: true, now }));
  const headings = [...svg.matchAll(/<title id="section-\d+-title">([^<]+)<\/title>/g)].map(match => match[1]);
  assert.deepEqual(headings, ['Repository languages', 'Activity pulse', 'GitHub profile']);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal([...svg.matchAll(/data-date=/g)].length, 365);
});

test('visual style and motion cannot trigger additional GitHub collection', async () => {
  const histories = [];
  for (const style of ['calendar', 'pulse', 'firefly', 'garden', 'city', 'constellation']) for (const motion of ['animated', 'static']) for (const show of ['activity', 'streaks', 'activity,streaks']) {
    const config = pulse({ scope: 'repositories', repositories: 'example/app', activity_style: style, activity_motion: motion, show });
    const calls = [];
    const snapshot = await collectCard(config, { now, transport: async url => {
      calls.push(url);
      const path = new URL(url).pathname;
      return new Response(JSON.stringify(['/commits', '/pulls', '/issues'].some(route => path.endsWith(route)) ? [] : { full_name: 'example/app', private: false, default_branch: 'main' }));
    } });
    renderCard(config, snapshot);
    histories.push(calls);
  }
  assert.equal(histories[0].length, 4);
  for (const calls of histories) assert.deepEqual(calls, histories[0]);
});
