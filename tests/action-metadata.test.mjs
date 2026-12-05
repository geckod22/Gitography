import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseDocument } from 'yaml';
import { CONFIG_SCHEMA, configurationFromActionInputs, normalizeConfiguration } from '../src/core/config.ts';

const document = parseDocument(readFileSync(new URL('../action.yml', import.meta.url), 'utf8'), { uniqueKeys: true });
const metadata = document.toJS();
const commonDefaults = Object.fromEntries(Object.keys(CONFIG_SCHEMA)
  .filter(key => metadata.inputs[key]?.default !== undefined)
  .map(key => [key, metadata.inputs[key].default]));

test('Action metadata is valid YAML with documented inputs and a separate release entry point', () => {
  assert.deepEqual(document.errors, []);
  assert.deepEqual(document.warnings, []);
  assert.equal(metadata.name, 'Gitography');
  assert.equal(typeof metadata.description, 'string');
  assert.deepEqual(metadata.runs, { using: 'node24', main: 'action/index.cjs' });
});

test('Action inputs expose exactly the common schema and three personal options', () => {
  assert.deepEqual(Object.keys(metadata.inputs).sort(), [...Object.keys(CONFIG_SCHEMA), 'token', 'include_private', 'output'].sort());
  for (const [key, input] of Object.entries(metadata.inputs)) {
    assert.equal(typeof input.description, 'string');
    assert.ok(input.description.trim().length > 0);
    assert.equal(input.required, key === 'username');
    if (input.default !== undefined) assert.equal(typeof input.default, 'string');
  }
});

test('Action common defaults cannot drift from shared configuration or override dynamic defaults', () => {
  for (const [key, option] of Object.entries(CONFIG_SCHEMA)) {
    const declared = metadata.inputs[key].default;
    if (option.default === null || option.default === '') assert.equal(declared, undefined, key);
    else assert.equal(declared, option.default, key);
  }
  assert.deepEqual(configurationFromActionInputs({ ...commonDefaults, username: 'example' }), normalizeConfiguration({ username: 'example' }));
});

test('Action metadata defaults preserve equivalent repository selection, exclusions and palette overrides', () => {
  const values = { ...commonDefaults, username: 'example', scope: 'repositories', repositories: 'example/app,other/archive', exclude_repos: 'other/archive', exclude_languages: 'Python', theme: 'github-light', accent: 'aabbcc', show: 'languages,stars,activity' };
  const { username } = values;
  const action = configurationFromActionInputs(values);
  assert.deepEqual(action, normalizeConfiguration(values));
  assert.deepEqual(action.effectiveRepositories, ['example/app']);
  assert.equal(action.title, 'Selected repositories');
  assert.equal(action.colors.bg, 'ffffff');
  assert.equal(action.colors.accent, 'aabbcc');
  assert.throws(() => configurationFromActionInputs({ ...commonDefaults, username, repositories: 'example/app' }), /scope/);
});

test('personal Action defaults require explicit private opt-in and keep credentials outside common configuration', () => {
  assert.equal(metadata.inputs.token.default, '${{ github.token }}');
  assert.equal(metadata.inputs.include_private.default, 'false');
  assert.equal(metadata.inputs.output.default, 'assets/gitography.svg');
  const common = configurationFromActionInputs({ ...commonDefaults, username: 'example' });
  for (const key of ['token', 'include_private', 'output']) {
    assert.equal(Object.hasOwn(common, key), false);
    assert.throws(() => configurationFromActionInputs({ ...commonDefaults, username: 'example', [key]: metadata.inputs[key].default }), /personal-only/);
  }
});

test('Action outputs describe only publication results and contain no metric or credential payload', () => {
  assert.deepEqual(Object.keys(metadata.outputs).sort(), ['changed', 'output_path']);
  for (const output of Object.values(metadata.outputs)) {
    assert.deepEqual(Object.keys(output), ['description']);
    assert.equal(typeof output.description, 'string');
    assert.match(output.description, /successful generation/);
  }
});
