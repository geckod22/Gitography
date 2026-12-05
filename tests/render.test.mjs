import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfiguration } from '../src/core/config.ts';
import { renderOverview } from '../src/core/render.ts';
import { demoOverview } from '../src/node/overview-data.ts';
import { measuredMetric, unavailableMetric } from '../src/core/results.ts';

const now = new Date('2026-11-27T12:00:00Z');
test('overview escapes hostile titles and includes accessible scope and data labels', () => {
  const config = normalizeConfiguration({ username: 'example', title: '<script> & "title"', theme: 'github-light' });
  const svg = renderOverview(config, demoOverview(config, now), { demo: true });
  assert.ok(!svg.includes('<script>'));
  assert.ok(!svg.includes('href='));
  assert.match(svg, /&lt;script&gt; &amp; &quot;title&quot;/);
  for (const value of ['<title', '<desc', 'GitHub profile', 'Last 365 days', 'UTC', 'Today is partial', 'Sample data', '#ffffff']) assert.ok(svg.includes(value));
});
test('partial samples and unavailable counts remain visibly distinct from zero', () => {
  const config = normalizeConfiguration({ username: 'example' });
  const snapshot = demoOverview(config, now);
  snapshot.metrics.commits = unavailableMetric(['permission-denied']);
  snapshot.metrics.prs = measuredMetric(0, { source: 'rest', observedAt: now.toISOString() });
  snapshot.metrics.issues = measuredMetric(2, { source: 'rest', observedAt: now.toISOString() }, ['pagination-limit']);
  const svg = renderOverview(config, snapshot);
  for (const text of ['Unavailable', 'Partial sample', 'Incomplete data', '>—<', '>0<']) assert.ok(svg.includes(text));
});
test('overview preserves requested order and rejects unsupported sections or scope mismatch', () => {
  const config = normalizeConfiguration({ username: 'example', show: 'issues,stars' });
  const snapshot = demoOverview(config, now);
  const svg = renderOverview(config, snapshot);
  assert.ok(svg.indexOf('>Issues<') < svg.indexOf('>Stars<'));
  assert.throws(() => renderOverview({ ...config, show: ['activity'] }, snapshot));
  assert.throws(() => renderOverview(config, { ...snapshot, scope: 'repositories' }));
});
