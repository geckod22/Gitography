import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfiguration as normalize, configurationFromActionInputs, ConfigurationError } from '../src/core/config.ts';

test('profile defaults are explicit, independent, and contain no credentials', () => {
  const first = normalize({ username: ' EXAMPLE ' });
  assert.equal(first.username, 'example');
  assert.equal(first.scope, 'profile');
  assert.equal(first.period, 'last-year');
  assert.equal(first.timezone, 'UTC');
  assert.equal(first.activityStyle, 'calendar');
  assert.equal(first.languageLayout, 'bars');
  assert.equal(first.languageMotion, 'static');
  assert.equal(first.activityMotion, 'animated');
  assert.equal(first.streakPeriod, 'last-year');
  assert.deepEqual(first.show, ['stars', 'commits', 'prs', 'issues']);
  first.colors.bg = '123456';
  first.show.push('activity');
  const second = normalize({ username: 'example' });
  assert.equal(second.colors.bg, '0d1117');
  assert.equal(second.show.length, 4);
});

test('Action common inputs normalize to the shared configuration contract', () => {
  const inputs = { username: 'Example', scope: 'repositories', repositories: 'Example/App,EXAMPLE/Archive,example/app', exclude_repos: 'example/archive', theme: 'github-light', accent: 'A371F7', show: 'activity,commits,activity,languages', exclude_languages: 'c++,C#,typescript', title: '<Custom & title>' };
  const result = normalize(inputs);
  assert.deepEqual(result, configurationFromActionInputs(inputs));
  assert.deepEqual(result.effectiveRepositories, ['example/app']);
  assert.deepEqual(result.show, ['activity', 'commits', 'languages']);
  assert.deepEqual(result.excludeLanguages, ['C++', 'C#', 'TypeScript']);
  assert.equal(result.colors.accent, 'a371f7');
  assert.equal(result.colors.bg, 'ffffff');
  assert.equal(result.title, '<Custom & title>'); // Escaping belongs to SVG rendering.
});

const invalid = [
  { language_motion: '' }, { language_motion: 'shimmer' },
  { language_motion: 'orbit' }, { language_layout: 'pie', language_motion: 'orbit' },
  { language_layout: 'donut', language_motion: 'flow' }, { language_layout: 'pie', language_motion: 'flow' },
  { language_layout: '' }, { language_layout: 'unknown' },
  { username: '' }, { username: '@example' }, { username: 'a--b' },
  { scope: 'automatic' }, { repositories: '' }, { exclude_repos: '' },
  { include_private: 'false' }, { token: 'DO-NOT-LEAK' }, { output: 'file.svg' }, { refresh: '1' },
  { scope: 'repositories' }, { scope: 'repositories', repositories: 'example/a, ' },
  { scope: 'repositories', repositories: 'example/..' },
  { scope: 'repositories', repositories: 'example/a', exclude_repos: 'example/b' },
  { scope: 'repositories', repositories: 'example/a', exclude_repos: 'example/a' },
  { bg: '#ffffff' }, { accent: 'xyzxyz' }, { theme: '' }, { period: 'all-time' },
  { show: '' }, { show: 'stars,bogus' }, { show: 'stars,' },
  { title: '' }, { title: 'x'.repeat(81) }, { title: 'a\nb' },
  { exclude_languages: 'TypoScript' }, { exclude_languages: 'JavaScript,,Python' },
  { username: 42 }, { theme: null },
  { activity_style: 'unknown' }, { activity_style: '' },
  { activity_motion: 'false' }, { activity_motion: '' },
  { activity_summary: 'all-time' }, { activity_summary: '' },
  { streak_period: '' }, { streak_period: 'forever' }, { streak_period: 'all-time' },
  { scope: 'repositories', repositories: 'example/app', show: 'streaks', streak_period: 'all-time' },
  { scope: 'repositories', repositories: Array.from({ length: 21 }, (_, i) => `example/r${i}`).join(',') },
];
for (const [index, input] of invalid.entries()) {
  test(`invalid configuration ${index + 1} is rejected without echoing input`, () => {
    assert.throws(() => normalize({ username: 'example', ...input }), error => {
      assert.ok(error instanceof ConfigurationError);
      assert.ok(!error.message.includes('DO-NOT-LEAK'));
      return true;
    });
  });
}


test('titles use Unicode code points and list normalization keeps limits meaningful', () => {
  assert.equal(normalize({ username: 'example', title: '🌟'.repeat(80) }).title.length, 160);
  const result = normalize({ username: 'example', scope: 'repositories', repositories: 'EXAMPLE/A,example/a', exclude_languages: 'javascript,JavaScript' });
  assert.deepEqual(result.repositories, ['example/a']);
  assert.deepEqual(result.excludeLanguages, ['JavaScript']);
});
