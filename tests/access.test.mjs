import test from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { normalizeConfiguration } from '../src/core/config.ts';
import { collectionAccessPolicy as policy, personalInputOptions, GitHubCredential, AccessPolicyError } from '../src/core/access.ts';

const profile = normalizeConfiguration({ username: 'example', show: 'commits,activity' });
const repos = normalizeConfiguration({ username: 'example', scope: 'repositories', repositories: 'example/a,example/b', exclude_repos: 'example/b' });
const publicEvidence = { publicOnly: true, publicProfile: true, privateProfile: false, privateOwnedRepositories: false, verifiedRepositories: [] };
const privateEvidence = { ...publicEvidence, publicOnly: false, privateProfile: true, verifiedRepositories: ['EXAMPLE/A'] };

test('public policy includes shared anonymous profile counts without private access', () => {
  assert.deepEqual(policy(profile, { environment: 'personal', includePrivate: false, evidence: publicEvidence }), {
    scope: 'profile', visibility: 'public', cache: 'public', anonymousProfileCounts: true,
  });
});


test('private capabilities cannot silently change public personal collection', () => {
  assert.throws(() => policy(profile, { environment: 'personal', includePrivate: false, evidence: privateEvidence }), /no private access/);
});

test('private profile aggregates require verified profile access and an isolated cache', () => {
  const context = { environment: 'personal', includePrivate: true, evidence: privateEvidence };
  assert.equal(policy(profile, context).cache, 'isolated-personal');
  assert.throws(() => policy(profile, { ...context, evidence: { ...privateEvidence, privateProfile: false } }), /aggregate/);
  assert.throws(() => policy(profile, { ...context, evidence: null }), /authorized credential/);
});

test('profile private stars require repository coverage in addition to profile scope', () => {
  const config = normalizeConfiguration({ username: 'example' });
  assert.throws(() => policy(config, { environment: 'personal', includePrivate: true, evidence: privateEvidence }), /coverage/);
  assert.equal(policy(config, { environment: 'personal', includePrivate: true, evidence: { ...privateEvidence, privateOwnedRepositories: true } }).visibility, 'private-authorized');
});

test('private repository policy checks effective selection, not excluded repositories', () => {
  const result = policy(repos, { environment: 'personal', includePrivate: true, evidence: privateEvidence });
  assert.equal(result.anonymousProfileCounts, false);
  assert.equal(result.cache, 'isolated-personal');
  assert.throws(() => policy(repos, { environment: 'personal', includePrivate: true, evidence: { ...privateEvidence, verifiedRepositories: [] } }), /every effective/);
});

test('unauthenticated public repository metadata policy is allowed only in personal mode', () => {
  assert.equal(policy(repos, { environment: 'personal', includePrivate: false, evidence: null }).visibility, 'public');
  assert.throws(() => policy(profile, { environment: 'personal', includePrivate: false, evidence: null }), /not been verified/);
});

test('credential serialization and inspection never expose the token', () => {
  const credential = new GitHubCredential('test-sensitive-value');
  for (const output of [JSON.stringify(credential), String(credential), inspect(credential)]) assert.ok(!output.includes('test-sensitive-value'));
  assert.equal(credential.headersFor('https://api.github.com/graphql').get('authorization'), 'Bearer test-sensitive-value');
  for (const url of ['http://api.github.com/graphql', 'https://attacker.invalid/', 'https://api.github.com.attacker.invalid/', 'https://user@api.github.com/graphql']) {
    assert.throws(() => credential.headersFor(url), AccessPolicyError);
  }
});

test('personal adapter splits secrets from common options and requires explicit boolean strings', () => {
  const split = personalInputOptions({ username: 'example', token: 'sensitive', include_private: 'false' });
  assert.deepEqual(split.common, { username: 'example' });
  assert.equal(split.includePrivate, false);
  assert.equal(split.output, 'assets/gitography.svg');
  assert.ok(!JSON.stringify(split).includes('sensitive'));
  assert.equal(personalInputOptions({}).credential, null);
  for (const flag of ['yes', '', true, null]) assert.throws(() => personalInputOptions({ include_private: flag }), AccessPolicyError);
});
