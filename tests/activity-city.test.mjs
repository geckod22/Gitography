import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfiguration } from '../src/core/config.ts';
import { readActionInputs } from '../src/action/inputs.ts';
import { activityWeeks } from '../src/core/activity-weeks.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectCard } from '../src/node/card-data.ts';
import { calendarValue, measuredMetric, unavailableMetric } from '../src/core/results.ts';

const now = () => new Date('2024-03-01T12:00:00Z');
const configFor = (options = {}) => normalizeConfiguration({ username: 'example', show: 'activity', activity_style: 'city', ...options });
function setCounts(snapshot, counts) {
  snapshot.metrics.activity = measuredMetric(calendarValue(snapshot.period, Object.fromEntries(snapshot.period.dates.map((date, index) => [date, counts[index]]))), { source: 'graphql', observedAt: snapshot.collectedAt });
}
const totals = svg => [...svg.matchAll(/data-week-total="(\d+)"/g)].map(match => Number(match[1]));

test('city inputs normalize consistently through Action and shared configuration', () => {
  assert.deepEqual(readActionInputs({ INPUT_USERNAME: 'example', INPUT_SHOW: 'activity', INPUT_ACTIVITY_STYLE: ' city ', INPUT_ACTIVITY_MOTION: ' static ' }).config, configFor({ activity_motion: 'static' }));
});

test('city retains exact weekly ranges and totals across all starting offsets', async () => {
  const config = configFor();
  for (let shift = 0; shift < 7; shift++) {
    const snapshot = await collectCard(config, { demo: true, now: () => new Date(now().getTime() + shift * 86_400_000) });
    const original = JSON.stringify(snapshot);
    const weeks = activityWeeks(snapshot.metrics.activity.value);
    const svg = renderCard(config, snapshot);
    assert.deepEqual(totals(svg), weeks.map(week => week.total));
    const ranges = [...svg.matchAll(/data-week-start="([^"]+)" data-week-end="([^"]+)"/g)].map(match => [match[1], match[2]]);
    assert.deepEqual(ranges, weeks.map(week => [week.days[0].date, week.days.at(-1).date]));
    assert.equal(totals(svg).reduce((sum, value) => sum + value, 0), snapshot.metrics.activity.value.total);
    assert.equal([...svg.matchAll(/data-building-height=/g)].length, weeks.filter(week => week.total > 0).length);
    assert.equal(JSON.stringify(snapshot), original);
  }
});

test('city preserves both metric scopes, themes, custom colors, private notices and safe markup', async () => {
  for (const scope of ['profile', 'repositories']) for (const theme of ['github-dark', 'github-light']) {
    const config = configFor({ scope, theme, title: '<title>&', accent: 'a371f7', ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectCard(config, { demo: true, now });
    snapshot.visibility = 'private-authorized';
    const svg = renderCard(config, snapshot, { demo: true });
    assert.match(svg, /width="580" height="350"/);
    assert.match(svg, /Today is partial/);
    assert.match(svg, /includes partial today/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Fictional sample data/);
    assert.match(svg, /&lt;title&gt;&amp;/);
    assert.match(svg, /fill="#a371f7"/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.match(svg, /Windows, background buildings, moon, and cars are decorative/);
    assert.match(svg, /Not a daily heatmap/);
    assert.match(svg, scope === 'profile' ? /contributions/ : /repository events/);
    assert.ok(!/data-date=|<script|<foreignObject|href=|url\(|NaN|undefined|Infinity/.test(svg));
  }
});

test('zero, single-week and dense high activity have honest counts and bounded buildings', async () => {
  const config = configFor();
  const snapshot = await collectCard(config, { demo: true, now });
  for (const index of [-1, 0, 364]) {
    setCounts(snapshot, Array.from({ length: 365 }, (_, day) => day === index ? 1_000_000 : 0));
    const svg = renderCard(config, snapshot);
    assert.equal([...svg.matchAll(/data-building-height=/g)].length, index < 0 ? 0 : 1);
    assert.equal(totals(svg).reduce((sum, value) => sum + value, 0), index < 0 ? 0 : 1_000_000);
    if (index < 0) {
      assert.match(svg, /No activity in this period/);
      assert.ok(!/<style|class="gitography-city/.test(svg));
    }
  }
  setCounts(snapshot, Array(365).fill(1_000_000));
  const svg = renderCard(config, snapshot);
  const heights = [...svg.matchAll(/data-building-height="([\d.]+)"/g)].map(match => Number(match[1]));
  assert.equal(heights.length, 53);
  assert.ok(heights.every(height => height > 14 && height <= 64));
  assert.equal(totals(svg).reduce((sum, value) => sum + value, 0), 365_000_000);
  assert.ok(svg.length < 400_000);
  assert.ok(!/NaN|undefined|Infinity/.test(svg));
});

test('static city is complete and incomplete data cannot look like an empty city', async () => {
  const config = configFor({ activity_motion: 'static' });
  const snapshot = await collectCard(config, { demo: true, now });
  const svg = renderCard(config, snapshot);
  assert.ok(svg.includes('data-building-height='));
  assert.ok(!/<style|<animate|animation-name|class="gitography-city/.test(svg));
  for (const status of ['partial', 'unavailable']) {
    snapshot.metrics.activity = status === 'partial' ? { ...snapshot.metrics.activity, status, issues: ['pagination-limit'] } : unavailableMetric(['rate-limited']);
    const unavailable = renderCard(config, snapshot);
    assert.match(unavailable, /City unavailable/);
    assert.ok(!/data-week-total=|data-building-height=|No activity in this period/.test(unavailable));
  }
});

test('city retains composition order and unique accessible IDs', async () => {
  const config = configFor({ show: 'languages,activity,stars' });
  const svg = renderCard(config, await collectCard(config, { demo: true, now }));
  assert.deepEqual([...svg.matchAll(/<title id="section-\d+-title">([^<]+)<\/title>/g)].map(match => match[1]), ['Repository languages', 'Activity city', 'GitHub profile']);
  assert.match(svg, /width="580" height="1024"/);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of svg.matchAll(/aria-labelledby="([^"]+)"/g)) for (const id of match[1].split(' ')) assert.ok(ids.includes(id));
});
