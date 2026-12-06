import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfiguration } from '../src/core/config.ts';
import { readActionInputs } from '../src/action/inputs.ts';
import { activityWeeks } from '../src/core/activity-weeks.ts';
import { renderCard } from '../src/core/render-card.ts';
import { collectCard } from '../src/node/card-data.ts';
import { calendarValue, measuredMetric, unavailableMetric } from '../src/core/results.ts';

const now = () => new Date('2024-03-01T12:00:00Z');
const configFor = (options = {}) => normalizeConfiguration({ username: 'example', show: 'activity', activity_style: 'constellation', ...options });
function setCounts(snapshot, counts) {
  snapshot.metrics.activity = measuredMetric(calendarValue(snapshot.period, Object.fromEntries(snapshot.period.dates.map((date, index) => [date, counts[index]]))), { source: 'graphql', observedAt: snapshot.collectedAt });
}
const stars = svg => [...svg.matchAll(/data-date="([^"]+)" data-star-count="(\d+)"/g)].map(match => ({ date: match[1], count: Number(match[2]) }));

test('constellation inputs normalize through shared configuration and Action', () => {
  assert.deepEqual(readActionInputs({ INPUT_USERNAME: 'example', INPUT_SHOW: 'activity', INPUT_ACTIVITY_STYLE: ' constellation ', INPUT_ACTIVITY_MOTION: ' static ' }).config, configFor({ activity_motion: 'static' }));
});

test('each positive day has exactly one star and weekly highlights are chosen without lost counts', async () => {
  const config = configFor();
  for (let shift = 0; shift < 7; shift++) {
    const snapshot = await collectCard(config, { demo: true, now: () => new Date(now().getTime() + shift * 86_400_000) });
    const original = JSON.stringify(snapshot);
    const svg = renderCard(config, snapshot);
    assert.deepEqual(stars(svg), snapshot.metrics.activity.value.days.filter(day => day.count > 0));
    assert.equal(stars(svg).reduce((sum, star) => sum + star.count, 0), snapshot.metrics.activity.value.total);
    const highlights = [...svg.matchAll(/data-date="([^"]+)"[^>]+data-week-highlight="true"/g)].map(match => match[1]);
    const expected = activityWeeks(snapshot.metrics.activity.value).map(week => week.days.filter(day => day.count > 0).sort((a, b) => b.count - a.count || a.date.localeCompare(b.date))[0]?.date).filter(Boolean);
    assert.deepEqual(highlights, expected);
    assert.equal(renderCard(config, snapshot), svg);
    assert.equal(JSON.stringify(snapshot), original);
  }
});

test('constellation retains scopes, colors, private labels, safe markup and bounded star positions', async () => {
  for (const scope of ['profile', 'repositories']) for (const theme of ['github-dark', 'github-light']) {
    const config = configFor({ scope, theme, title: '<title>&', accent: 'a371f7', ...(scope === 'repositories' ? { repositories: 'example/app' } : {}) });
    const snapshot = await collectCard(config, { demo: true, now });
    snapshot.visibility = 'private-authorized';
    const svg = renderCard(config, snapshot, { demo: true });
    assert.match(svg, /width="580" height="350"/);
    assert.match(svg, /Today is partial/);
    assert.match(svg, /Private data enabled/);
    assert.match(svg, /Fictional sample data/);
    assert.match(svg, /&lt;title&gt;&amp;/);
    assert.match(svg, /fill="#a371f7"/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.match(svg, /not repository relationships/);
    assert.match(svg, scope === 'profile' ? /contributions/ : /repository events/);
    assert.ok(!/<script|<foreignObject|href=|url\(|NaN|undefined|Infinity/.test(svg));
    const positions = [...svg.matchAll(/data-star-count="\d+"[^>]*><title>[^<]+<\/title><circle cx="([\d.]+)" cy="([\d.]+)"/g)].map(match => [Number(match[1]), Number(match[2])]);
    assert.equal(positions.length, stars(svg).length);
    assert.ok(positions.every(([x, y]) => x >= 28 && x <= 548 && y >= 154 && y <= 226));
  }
});

test('zero, single-day, single-week and high activity avoid fabricated stars or zero-length motion', async () => {
  const config = configFor();
  const snapshot = await collectCard(config, { demo: true, now });
  for (const index of [-1, 0, 364]) {
    setCounts(snapshot, Array.from({ length: 365 }, (_, day) => day === index ? 1_000_000 : 0));
    const svg = renderCard(config, snapshot);
    assert.equal(stars(svg).length, index < 0 ? 0 : 1);
    assert.ok(!svg.includes('<animateMotion'));
    if (index < 0) {
      assert.match(svg, /No activity in this period/);
      assert.ok(!svg.includes('<style>'));
    }
    if (index === 364) assert.match(svg, /1,000,000 contributions \(partial day\)/);
  }
  const singleWeek = new Set(activityWeeks(snapshot.metrics.activity.value)[1].days.map(day => day.date));
  setCounts(snapshot, snapshot.period.dates.map(date => singleWeek.has(date) ? 1 : 0));
  assert.ok(!renderCard(config, snapshot).includes('<animateMotion'));
  setCounts(snapshot, Array(365).fill(1_000_000));
  const dense = renderCard(config, snapshot);
  assert.equal(stars(dense).length, 365);
  assert.match(dense, /365,000,000 contributions/);
  assert.ok(dense.length < 500_000);
  assert.ok(!/NaN|undefined|Infinity/.test(dense));
});

test('static constellation is complete and incomplete data is unavailable rather than an empty sky', async () => {
  const config = configFor({ activity_motion: 'static' });
  const snapshot = await collectCard(config, { demo: true, now });
  const svg = renderCard(config, snapshot);
  assert.deepEqual(stars(svg), snapshot.metrics.activity.value.days.filter(day => day.count > 0));
  assert.ok(!/<style|<animate|animation-name|gitography-constellation-light/.test(svg));
  for (const status of ['partial', 'unavailable']) {
    snapshot.metrics.activity = status === 'partial' ? { ...snapshot.metrics.activity, status, issues: ['pagination-limit'] } : unavailableMetric(['rate-limited']);
    const unavailable = renderCard(config, snapshot);
    assert.match(unavailable, /Constellation unavailable/);
    assert.ok(!/data-star-count=|No activity in this period/.test(unavailable));
  }
});

test('constellation composes in requested order without duplicate accessible IDs', async () => {
  const config = configFor({ show: 'languages,activity,stars' });
  const svg = renderCard(config, await collectCard(config, { demo: true, now }));
  assert.deepEqual([...svg.matchAll(/<title id="section-\d+-title">([^<]+)<\/title>/g)].map(match => match[1]), ['Repository languages', 'Activity constellation', 'GitHub profile']);
  assert.match(svg, /width="580" height="1024"/);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of svg.matchAll(/aria-labelledby="([^"]+)"/g)) for (const id of match[1].split(' ')) assert.ok(ids.includes(id));
});
