import type { NormalizedConfig } from './config.ts';

export class AccessPolicyError extends Error {
  constructor(message: string) { super(message); this.name = 'AccessPolicyError'; }
}

// Construct only from trusted adapter/API checks, never from visual options or user claims.
// This describes observed capabilities; it does not perform GitHub authorization itself.
export interface CredentialEvidence {
  publicOnly: boolean;
  publicProfile: boolean;
  privateProfile: boolean;
  privateMergedPullRequests?: boolean;
  privateOwnedRepositories: boolean;
  verifiedRepositories: readonly string[];
}

export type AccessPolicy = {
  scope: NormalizedConfig['scope'];
  visibility: 'public';
  cache: 'public';
  anonymousProfileCounts: boolean;
} | {
  scope: NormalizedConfig['scope'];
  visibility: 'private-authorized';
  cache: 'isolated-personal';
  anonymousProfileCounts: boolean;
};

export interface AccessContext {
  environment: 'personal';
  includePrivate: boolean;
  evidence: CredentialEvidence | null;
}

export function collectionAccessPolicy(config: NormalizedConfig, context: AccessContext): AccessPolicy {
  if (typeof context.includePrivate !== 'boolean' || context.environment !== 'personal') {
    throw new AccessPolicyError('Invalid collection access context.');
  }
  const evidence = context.evidence;
  const profileActivity = config.scope === 'profile' && config.show.some(section => ['commits', 'prs', 'merged_prs', 'reviews', 'issues', 'activity', 'streaks'].includes(section));
  if (!context.includePrivate) {
    // A personal token with private access is also unsafe for public-profile aggregates.
    if (evidence && !evidence.publicOnly) throw new AccessPolicyError('Public collection requires a credential verified to have no private access.');
    if (profileActivity && !evidence?.publicProfile) throw new AccessPolicyError('Public profile activity access has not been verified.');
    return Object.freeze({ scope: config.scope, visibility: 'public', cache: 'public', anonymousProfileCounts: config.scope === 'profile' });
  }
  if (!evidence || evidence.publicOnly) throw new AccessPolicyError('Private collection requires an authorized credential.');
  if (config.scope === 'profile') {
    if (profileActivity && !evidence.privateProfile) throw new AccessPolicyError('Private profile aggregate access has not been verified.');
    if (config.show.includes('merged_prs') && !evidence.privateMergedPullRequests) throw new AccessPolicyError('Private profile merged pull request access has not been verified.');
    if (config.show.some(section => ['stars', 'languages'].includes(section)) && !evidence.privateOwnedRepositories) {
      throw new AccessPolicyError('Private owned-repository coverage has not been verified.');
    }
  } else {
    const allowed = new Set(evidence.verifiedRepositories.map(name => name.toLowerCase()));
    if (config.effectiveRepositories.some(name => !allowed.has(name))) {
      throw new AccessPolicyError('Access to every effective selected repository must be verified for private collection.');
    }
  }
  return Object.freeze({ scope: config.scope, visibility: 'private-authorized', cache: 'isolated-personal', anonymousProfileCounts: config.scope === 'profile' });
}

// Private fields prevent accidental JSON/log inspection of the secret. Capability evidence
// is deliberately separate: creating a credential does not grant any collection capability.
export class GitHubCredential {
  #token: string;
  constructor(token: string) {
    if (!token || token.trim() !== token || /\s/.test(token)) throw new AccessPolicyError('Invalid credential format.');
    this.#token = token;
    Object.freeze(this);
  }
  headersFor(url: string): Headers {
    const target = new URL(url);
    if (target.origin !== 'https://api.github.com' || target.username || target.password) {
      throw new AccessPolicyError('Credentials may only be attached to the GitHub API origin.');
    }
    return new Headers({ authorization: `Bearer ${this.#token}` });
  }
  toJSON(): string { return '[redacted GitHub credential]'; }
  toString(): string { return '[redacted GitHub credential]'; }
}

export function personalInputOptions(inputs: Readonly<Record<string, unknown>>): {
  common: Record<string, unknown>; includePrivate: boolean; output: string; credential: GitHubCredential | null;
} {
  const common = Object.fromEntries(Object.entries(inputs).filter(([key]) => !['token', 'include_private', 'output'].includes(key)));
  const flag = inputs.include_private;
  if (flag !== undefined && flag !== 'true' && flag !== 'false') throw new AccessPolicyError('include_private must be explicitly true or false.');
  const token = inputs.token;
  if (token !== undefined && typeof token !== 'string') throw new AccessPolicyError('Invalid credential input.');
  const output = inputs.output ?? 'assets/gitography.svg';
  if (typeof output !== 'string' || !output.trim() || [...output].some(character => character.charCodeAt(0) < 32)) throw new AccessPolicyError('Invalid output path.');
  return { common, includePrivate: flag === 'true', output, credential: token ? new GitHubCredential(token) : null };
}
