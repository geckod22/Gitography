import { publicRepositories } from './public-repositories.ts';
import type { NormalizedConfig } from './config.ts';
import { collectionAccessPolicy } from './access.ts';
import { createActivityPeriod, createDataSnapshot, countValue, measuredMetric, unavailableMetric } from './results.ts';
import type { DataSnapshot } from './results.ts';
import { API_ORIGIN, createClient, object } from './github-client.ts';

const QUERY = `query PublicOverview($login: String!, $from: DateTime!, $to: DateTime!, $reviews: Boolean!) {
 user(login: $login) { contributionsCollection(from: $from, to: $to) {
  startedAt endedAt totalCommitContributions totalIssueContributions totalPullRequestContributions
  totalPullRequestReviewContributions @include(if: $reviews)
 } }
}`;

// Public-only credential designation is a trusted operator declaration, not inferred
// from a token name or a successful query. It cannot be established by this API call.
export async function collectProfileOverview(config: NormalizedConfig, options: {
  token: string | undefined; publicOnlyConfirmed: boolean; transport?: typeof fetch; now?: () => Date;
}): Promise<DataSnapshot> {
  if (config.scope !== 'profile') throw new Error('Profile collection requires profile scope.');
  const needsActivity = config.show.some(key => ['commits', 'prs', 'reviews', 'issues'].includes(key));
  if (needsActivity && (!options.publicOnlyConfirmed || !options.token)) throw new Error('Profile collection requires GITOGRAPHY_TOKEN and --public-token-only confirmation.');
  const clock = options.now ?? (() => new Date());
  const started = clock();
  const period = createActivityPeriod(started);
  const client = createClient({ username: config.username, ...(needsActivity && options.token ? { token: options.token } : {}), ...(options.transport ? { transport: options.transport } : {}) });
  const number = (value: unknown): number => {
    if (typeof value !== 'number') throw new Error('Invalid profile count.');
    return countValue(value);
  };
  const counts = { commits: 0, prs: 0, reviews: 0, issues: 0 };
  if (needsActivity) {
    const result = await client.request(`${API_ORIGIN}/graphql`, { query: QUERY, variables: { login: config.username, from: period.from, to: period.to, reviews: config.show.includes('reviews') } });
    const envelope = object(result.value);
    if ('errors' in envelope) throw new Error('Profile query failed; partial data was rejected.');
    const data = object(envelope.data);
    if (data.user === null) throw new Error('GitHub profile not found.');
    const contributions = object(object(data.user).contributionsCollection);
    if (typeof contributions.startedAt !== 'string' || typeof contributions.endedAt !== 'string' ||
        Date.parse(contributions.startedAt) !== Date.parse(period.from) ||
        Math.floor(Date.parse(contributions.endedAt) / 1000) !== Math.floor(Date.parse(period.to) / 1000)) {
      throw new Error('Profile activity period did not match the requested interval.');
    }
    counts.commits = number(contributions.totalCommitContributions);
    counts.prs = number(contributions.totalPullRequestContributions);
    counts.issues = number(contributions.totalIssueContributions);
    if (config.show.includes('reviews')) counts.reviews = number(contributions.totalPullRequestReviewContributions);
  }
  let stars = 0;
  if (config.show.includes('stars')) for (const repo of await publicRepositories(config, client)) {
    stars = countValue(stars + number(repo.stargazers_count));
  }
  const finished = clock();
  const policy = collectionAccessPolicy(config, { environment: 'personal', includePrivate: false, evidence: needsActivity ? {
    publicOnly: options.publicOnlyConfirmed, publicProfile: true, privateProfile: false, privateOwnedRepositories: false, verifiedRepositories: [],
  } : null });
  const snapshot = createDataSnapshot(config, policy, finished, {
    stars: config.show.includes('stars') ? measuredMetric(stars, { source: 'rest', observedAt: started.toISOString() }) : unavailableMetric(['not-requested']),
    commits: config.show.includes('commits') ? measuredMetric(counts.commits, { source: 'graphql', observedAt: started.toISOString() }) : unavailableMetric(['not-requested']),
    prs: config.show.includes('prs') ? measuredMetric(counts.prs, { source: 'graphql', observedAt: started.toISOString() }) : unavailableMetric(['not-requested']),
    issues: config.show.includes('issues') ? measuredMetric(counts.issues, { source: 'graphql', observedAt: started.toISOString() }) : unavailableMetric(['not-requested']),
    languages: unavailableMetric(['not-requested']), activity: unavailableMetric(['not-requested']),
    ...(config.show.includes('reviews') ? { reviews: measuredMetric(counts.reviews, { source: 'graphql', observedAt: started.toISOString() }) } : {}),
  }, period);
  return snapshot;
}
