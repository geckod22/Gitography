import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfiguration } from '../src/core/config.ts';
import { readActionInputs } from '../src/action/inputs.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectCard } from '../src/node/card-data.ts';
import { calendarValue, measuredMetric, unavailableMetric } from '../src/core/results.ts';

const now = () => new Date('2024-03-01T12:00:00Z');
const configFor = (options = {}) => normalizeConfiguration({ username: 'example', show: 'activity', activity_style: 'firefly', ...options });
function setCounts(snapshot, counts) {
  snapshot.metrics.activity = measuredMetric(calendarValue(snapshot.period, Object.fromEntries(snapshot.period.dates.map((date, index) => [date, counts[index]]))), { source: 'graphql', observedAt: now().toISOString() });
}
const dateRects = svg => [...svg.matchAll(/<rect data-date=[\s\S]*?<\/rect>/g)].map(match => match[0]);

test('firefly is normalized consistently through shared configuration and Action inputs', () => {
  const action = readActionInputs({ INPUT_USERNAME: 'example', INPUT_SHOW: 'activity', INPUT_ACTIVITY_STYLE: ' firefly ', INPUT_ACTIVITY_MOTION: ' static ' });
  assert.deepEqual(action.config, configFor({ activity_motion: 'static' }));
  assert.equal(configFor().activityMotion, 'animated');
});

test('firefly retains every measured date, both scope definitions, themes and private notices', async () => {
  for (const scope of ['profile', 'repositories']) for (const theme of ['github-dark', 'github-light']) {
    const config = configFor({ scope, theme, title: '<title>&', accent: 'a371f7', ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectCard(config, { demo: true, now });
    snapshot.visibility = 'private-authorized';
    const svg = renderCard(config, snapshot, { demo: true });
    assert.deepEqual(dateRects(svg), dateRects(renderCard({ ...config, activityStyle: 'calendar' }, snapshot)));
    assert.equal(dateRects(svg).length, 365);
    assert.match(svg, /2024-02-29/);
    assert.match(svg, /width="580" height="350"/);
    assert.match(svg, /Today is partial/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Fictional sample data/);
    assert.match(svg, /&lt;title&gt;&amp;/);
    assert.match(svg, /not a chronological replay/);
    assert.match(svg, /class="gitography-firefly-motion" aria-hidden="true"/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.match(svg, /fill="#a371f7"/);
    assert.match(svg, scope === 'profile' ? /contributions/ : /repository events/);
    assert.ok(!/<script|<foreignObject|href=|url\(|NaN|undefined|Infinity/.test(svg));
  }
});

test('flight visits each positive day exactly once along actual Sunday-aligned cell centers', async () => {
  const config = configFor();
  const snapshot = await collectCard(config, { demo: true, now });
  const counts = Array.from({ length: 365 }, (_, index) => index % 4 ? index % 17 + 1 : 0);
  setCounts(snapshot, counts);
  const svg = renderCard(config, snapshot);
  const visits = [...svg.matchAll(/data-activity-visit="([^"]+)"/g)].map(match => match[1]);
  const active = snapshot.metrics.activity.value.days.filter(day => day.count > 0);
  assert.equal(visits.length, active.length);
  assert.deepEqual([...visits].sort(), active.map(day => day.date).sort());
  assert.equal(new Set(visits).size, visits.length);
  const grid = new Map([...svg.matchAll(/data-date="([^"]+)" x="([\d.]+)" y="([\d.]+)"/g)].map(match => [match[1], { x: Number(match[2]), y: Number(match[3]) }]));
  const expected = active.map(day => ({ date: day.date, ...grid.get(day.date) })).sort((a, b) => a.x - b.x || ((a.x - 24) / 10 % 2 ? b.y - a.y : a.y - b.y));
  assert.deepEqual(visits, expected.map(day => day.date));
  const path = svg.match(/<animateMotion path="([^"]+)"/)?.[1];
  const centers = [...path.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map(match => [Number(match[1]), Number(match[2])]);
  assert.deepEqual(centers, expected.map(day => [day.x + 4, day.y + 4.5]));
  for (const [x, y] of centers) assert.ok(x >= 28 && x <= 548 && y >= 154.5 && y <= 226.5);
  for (const match of svg.matchAll(/keyTimes="([^"]+)"/g)) {
    const times = match[1].split(';').map(Number);
    assert.equal(times[0], 0);
    assert.equal(times.at(-1), 1);
    assert.ok(times.every((value, index) => !index || value > times[index - 1]));
  }
});

test('empty, single-day and dense high-count histories avoid phantom or zero-length flight paths', async () => {
  const config = configFor();
  const snapshot = await collectCard(config, { demo: true, now });
  for (const activeIndex of [-1, 0, 364]) {
    const counts = Array.from({ length: 365 }, (_, index) => index === activeIndex ? 1_000_000 : 0);
    setCounts(snapshot, counts);
    const svg = renderCard(config, snapshot);
    assert.equal([...svg.matchAll(/data-activity-visit=/g)].length, activeIndex < 0 ? 0 : 1);
    assert.ok(!svg.includes('<animateMotion'));
    assert.equal(svg.includes('class="gitography-firefly-motion"'), activeIndex >= 0);
    assert.ok(!/NaN|Infinity|undefined/.test(svg));
    assert.match(svg, activeIndex < 0 ? /0 contributions/ : /1,000,000 contributions/);
  }
  setCounts(snapshot, Array(365).fill(1_000_000));
  const dense = renderCard(config, snapshot);
  assert.equal([...dense.matchAll(/data-activity-visit=/g)].length, 365);
  assert.match(dense, /365,000,000 contributions/);
  assert.ok(dense.length < 400_000);
});

test('static and incomplete firefly outputs contain no decorative motion or fabricated activity', async () => {
  const config = configFor();
  const snapshot = await collectCard(config, { demo: true, now });
  const still = renderCard({ ...config, activityMotion: 'static' }, snapshot);
  assert.match(still, /Activity firefly/);
  assert.equal(dateRects(still).length, 365);
  assert.ok(!/<style|<animate|gitography-firefly-motion|data-activity-visit=/.test(still));
  for (const status of ['partial', 'unavailable']) {
    snapshot.metrics.activity = status === 'partial' ? { ...snapshot.metrics.activity, status, issues: ['pagination-limit'] } : unavailableMetric(['rate-limited']);
    const svg = renderCard(config, snapshot);
    assert.match(svg, /Calendar unavailable/);
    assert.ok(!/data-date=|<style|<animate|data-activity-visit=/.test(svg));
  }
});

test('firefly keeps section ordering, accessibility identifiers, and bounded composition dimensions', async () => {
  const config = configFor({ show: 'languages,activity,stars' });
  const svg = renderCard(config, await collectCard(config, { demo: true, now }));
  assert.deepEqual([...svg.matchAll(/<title id="section-\d+-title">([^<]+)<\/title>/g)].map(match => match[1]), ['Repository languages', 'Activity firefly', 'GitHub profile']);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of svg.matchAll(/aria-labelledby="([^"]+)"/g)) for (const id of match[1].split(' ')) assert.ok(ids.includes(id));
  assert.match(svg, /width="580" height="1024"/);
});
