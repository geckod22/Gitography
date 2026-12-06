import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfiguration } from '../src/core/config.ts';
import { readActionInputs } from '../src/action/inputs.ts';
import { activityWeeks } from '../src/core/activity-weeks.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectCard } from '../src/node/card-data.ts';
import { calendarValue, measuredMetric, unavailableMetric } from '../src/core/results.ts';

const now = () => new Date('2024-03-01T12:00:00Z');
const configFor = (options = {}) => normalizeConfiguration({ username: 'example', show: 'activity', activity_style: 'garden', ...options });
function setCounts(snapshot, counts) {
  snapshot.metrics.activity = measuredMetric(calendarValue(snapshot.period, Object.fromEntries(snapshot.period.dates.map((date, index) => [date, counts[index]]))), { source: 'graphql', observedAt: snapshot.collectedAt });
}
const weekTotals = svg => [...svg.matchAll(/data-week-total="(\d+)"/g)].map(match => Number(match[1]));

test('garden inputs normalize consistently through Action and shared configuration', () => {
  const action = readActionInputs({ INPUT_USERNAME: 'example', INPUT_SHOW: 'activity', INPUT_ACTIVITY_STYLE: ' garden ', INPUT_ACTIVITY_MOTION: ' static ' });
  assert.deepEqual(action.config, configFor({ activity_motion: 'static' }));
});

test('weekly aggregation partitions every date once across all Sunday offsets and leap boundaries', async () => {
  for (let shift = 0; shift < 7; shift++) {
    const snapshot = await collectCard(configFor(), { demo: true, now: () => new Date(now().getTime() + shift * 86_400_000) });
    const calendar = snapshot.metrics.activity.value;
    const original = JSON.stringify(calendar);
    const weeks = activityWeeks(calendar);
    assert.equal(weeks.length, 53);
    assert.deepEqual(weeks.flatMap(week => week.days), calendar.days);
    assert.equal(weeks.reduce((sum, week) => sum + week.total, 0), calendar.total);
    const offset = new Date(`${calendar.days[0].date}T00:00:00Z`).getUTCDay();
    assert.equal(weeks[0].days.length, 7 - offset);
    for (const week of weeks.slice(1)) assert.equal(new Date(`${week.days[0].date}T00:00:00Z`).getUTCDay(), 0);
    assert.ok(weeks.every(week => week.days.length > 0 && week.days.length <= 7));
    weeks[0].days[0].count = 123456;
    assert.equal(JSON.stringify(calendar), original);
  }
});

test('garden preserves measured totals, scope, theme overrides, privacy and period presentation', async () => {
  for (const scope of ['profile', 'repositories']) for (const theme of ['github-dark', 'github-light']) {
    const config = configFor({ scope, theme, title: '<title>&', accent: 'a371f7', ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectCard(config, { demo: true, now });
    snapshot.visibility = 'private-authorized';
    const svg = renderCard(config, snapshot, { demo: true });
    assert.equal(weekTotals(svg).length, 53);
    assert.equal(weekTotals(svg).reduce((sum, value) => sum + value, 0), snapshot.metrics.activity.value.total);
    assert.equal([...svg.matchAll(/data-plant="true"/g)].length, activityWeeks(snapshot.metrics.activity.value).filter(week => week.total > 0).length);
    assert.match(svg, /Not a daily heatmap/);
    assert.match(svg, /width="580" height="350"/);
    assert.match(svg, /Today is partial/);
    assert.match(svg, /includes partial today/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Fictional sample data/);
    assert.match(svg, /&lt;title&gt;&amp;/);
    assert.match(svg, /fill="#a371f7"/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.match(svg, scope === 'profile' ? /contributions/ : /repository events/);
    assert.ok(!/data-date=|<script|<foreignObject|href=|url\(|NaN|undefined|Infinity/.test(svg));
  }
});

test('zero activity has bare ground, sparse activity has one plant, and high totals stay bounded', async () => {
  const config = configFor();
  const snapshot = await collectCard(config, { demo: true, now });
  for (const activeIndex of [-1, 0, 364]) {
    setCounts(snapshot, Array.from({ length: 365 }, (_, index) => index === activeIndex ? 1_000_000 : 0));
    const svg = renderCard(config, snapshot);
    assert.equal([...svg.matchAll(/data-plant="true"/g)].length, activeIndex < 0 ? 0 : 1);
    assert.equal(weekTotals(svg).reduce((sum, value) => sum + value, 0), activeIndex < 0 ? 0 : 1_000_000);
    if (activeIndex < 0) {
      assert.match(svg, /No activity in this period/);
      assert.ok(!svg.includes('<style>'));
    }
  }
  setCounts(snapshot, Array(365).fill(1_000_000));
  const dense = renderCard(config, snapshot);
  assert.equal(weekTotals(dense).reduce((sum, value) => sum + value, 0), 365_000_000);
  assert.ok(dense.length < 150_000);
  const heights = [...dense.matchAll(/data-plant="true"[^>]*><path d="M0 0 Q[^ ]+ [^ ]+ [^ ]+ (-?[\d.]+)"/g)].map(match => Number(match[1]));
  assert.equal(heights.length, 53);
  assert.ok(heights.every(height => height >= -78 && height < 0));
  assert.ok(!/NaN|undefined|Infinity/.test(dense));
});

test('static garden is fully grown and unavailable data never becomes a zero garden', async () => {
  const config = configFor({ activity_motion: 'static' });
  const snapshot = await collectCard(config, { demo: true, now });
  const svg = renderCard(config, snapshot);
  assert.ok(svg.includes('data-plant="true"'));
  assert.ok(!/<style|<animate|animation-name|class="gitography-garden/.test(svg));
  for (const status of ['partial', 'unavailable']) {
    snapshot.metrics.activity = status === 'partial' ? { ...snapshot.metrics.activity, status, issues: ['pagination-limit'] } : unavailableMetric(['rate-limited']);
    const incomplete = renderCard(config, snapshot);
    assert.match(incomplete, /Garden unavailable/);
    assert.ok(!/data-week-total=|data-plant=|No activity in this period/.test(incomplete));
  }
});

test('garden retains composition order and unique accessible IDs', async () => {
  const config = configFor({ show: 'languages,activity,stars' });
  const svg = renderCard(config, await collectCard(config, { demo: true, now }));
  assert.deepEqual([...svg.matchAll(/<title id="section-\d+-title">([^<]+)<\/title>/g)].map(match => match[1]), ['Repository languages', 'Activity garden', 'GitHub profile']);
  assert.match(svg, /width="580" height="1024"/);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of svg.matchAll(/aria-labelledby="([^"]+)"/g)) for (const id of match[1].split(' ')) assert.ok(ids.includes(id));
});
