import type { NormalizedConfig } from '../core/config.ts';
import { collectionAccessPolicy } from '../core/access.ts';
import { API_ORIGIN, createClient, count, object } from '../core/github-client.ts';
import { aggregateLanguages } from '../core/languages.ts';
import { profileCalendar, profileCollection } from '../core/profile-response.ts';
import { collectRepositoryActivity } from '../core/repository-activity.ts';
import type { RepositoryActivityKind } from '../core/repository-activity.ts';
import { calendarValue, countValue, createActivityPeriod, createDataSnapshot, measuredMetric, unavailableMetric } from '../core/results.ts';
import type { ActivityPeriod, CollectedMetrics, DataSnapshot, LanguageBytes } from '../core/results.ts';
import { collectCard } from '../node/card-data.ts';
import { verifyProfileCredential } from './credentials.ts';
import { collectProfileHistory } from '../core/profile-history.ts';
import { ActionError } from './errors.ts';
import { collectMergedPullRequests } from '../core/merged-prs.ts';
import { collectRepositoryReviews } from '../core/reviewed-prs.ts';

interface Options { includePrivate: boolean; token: string; transport?: typeof fetch; now?: () => Date }
type Client = ReturnType<typeof createClient>;

function emptyMetrics(): CollectedMetrics {
  return { stars: unavailableMetric(['not-requested']), commits: unavailableMetric(['not-requested']), prs: unavailableMetric(['not-requested']), issues: unavailableMetric(['not-requested']), languages: unavailableMetric(['not-requested']), activity: unavailableMetric(['not-requested']) };
}

function repository(raw: unknown, expectedOwner: string, expected?: string): Record<string, unknown> {
  const value = object(raw);
  if (typeof value.full_name !== 'string' || typeof value.private !== 'boolean' || !/^[\w.-]+\/[\w.-]{1,100}$/.test(value.full_name) || ['.', '..'].includes(value.full_name.split('/')[1] ?? '')) throw new ActionError('Invalid repository identity or visibility.');
  const name = value.full_name.toLowerCase();
  if (expected) {
    if (name !== expected) throw new ActionError('Repository identity did not match the requested scope.');
  } else {
    const owner = object(value.owner).login;
    if (name.split('/')[0] !== expectedOwner || typeof owner !== 'string' || owner.toLowerCase() !== expectedOwner) throw new ActionError('Repository ownership did not match the requested user.');
  }
  return value;
}

async function ownedRepositories(client: Client, username: string): Promise<Record<string, unknown>[]> {
  const initial = new URL(`${API_ORIGIN}/user/repos?affiliation=owner&visibility=all&sort=full_name&per_page=100&page=1`);
  let next: string | null = initial.href;
  const names = new Set<string>();
  const values: Record<string, unknown>[] = [];
  let pageNumber = 1;
  while (next) {
    if (pageNumber > 10) throw new ActionError('Owned repository pagination is incomplete.');
    const link = new URL(next);
    if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || link.pathname !== initial.pathname || link.searchParams.getAll('page').length !== 1 || link.searchParams.get('page') !== String(pageNumber)) throw new ActionError('Unsafe owned repository pagination.');
    const url = new URL(initial);
    url.searchParams.set('page', String(pageNumber));
    const result = await client.request(url.href);
    if (!Array.isArray(result.value)) throw new ActionError('Invalid owned repository list.');
    for (const raw of result.value) {
      const value = repository(raw, username);
      const name = String(value.full_name).toLowerCase();
      if (names.has(name)) throw new ActionError('Duplicate owned repository.');
      names.add(name);
      values.push(value);
    }
    next = result.next;
    pageNumber++;
  }
  return values;
}

async function metadataMetrics(config: NormalizedConfig, client: Client, repositories: Record<string, unknown>[], metrics: CollectedMetrics, period: ActivityPeriod): Promise<void> {
  const provenance = { source: 'rest', observedAt: period.to } as const;
  if (config.show.includes('stars')) metrics.stars = measuredMetric(repositories.reduce((sum, value) => countValue(sum + count(value.stargazers_count)), 0), provenance);
  if (config.show.includes('languages')) {
    const lists: LanguageBytes[][] = [];
    let requests = 0;
    for (const value of repositories) {
      if (typeof value.fork !== 'boolean') throw new ActionError('Invalid repository fork state.');
      if (value.fork) continue;
      if (++requests > 100) throw new ActionError('Language request limit reached.');
      const result = object((await client.request(`${API_ORIGIN}/repos/${String(value.full_name).toLowerCase()}/languages`)).value);
      lists.push(Object.entries(result).map(([name, bytes]) => ({ name, bytes: count(bytes) })));
    }
    metrics.languages = measuredMetric(aggregateLanguages(lists, config.excludeLanguages), provenance);
  }
}

export async function collectActionCard(config: NormalizedConfig, options: Options): Promise<DataSnapshot> {
  const profileContributions = config.scope === 'profile' && config.show.some(key => ['commits', 'prs', 'reviews', 'issues', 'activity', 'streaks'].includes(key));
  const profileMerged = config.scope === 'profile' && config.show.includes('merged_prs');
  const profileActivity = profileContributions || profileMerged;
  const calendarRequested = config.show.includes('activity') || config.show.includes('streaks');
  const owned = config.show.some(key => key === 'stars' || key === 'languages');
  if (!options.includePrivate) {
    if (profileActivity) {
      if (!options.token) throw new ActionError('Profile activity requires a verifiable credential.');
      await verifyProfileCredential(config.username, options.token, false, false, true, options.transport);
    }
    return collectCard(config, { ...(profileActivity ? { token: options.token, publicOnlyConfirmed: true } : {}), ...(options.transport ? { transport: options.transport } : {}), ...(options.now ? { now: options.now } : {}) });
  }
  if (!options.token) throw new ActionError('Private collection requires an explicit credential.');
  if (config.scope === 'profile') await verifyProfileCredential(config.username, options.token, true, owned, profileActivity, options.transport, profileMerged);
  const clock = options.now ?? (() => new Date());
  const period = createActivityPeriod(clock());
  const client = createClient({ username: config.username, token: options.token, ...(options.transport ? { transport: options.transport } : {}) });
  const metrics = emptyMetrics();
  const repositories: Record<string, unknown>[] = [];
  if (config.scope === 'repositories' && config.show.includes('reviews')) metrics.reviews = measuredMetric(await collectRepositoryReviews(config, period, { username: config.username, token: options.token, includePrivate: true, ...(options.transport ? { transport: options.transport } : {}) }), { source: 'rest', observedAt: period.to });
  if (config.show.includes('merged_prs')) metrics.merged_prs = measuredMetric(await collectMergedPullRequests(config, period, { username: config.username, token: options.token, includePrivate: true, ...(options.transport ? { transport: options.transport } : {}) }), { source: config.scope === 'profile' ? 'graphql' : 'rest', observedAt: period.to });
  if (config.scope === 'profile') {
    if (profileContributions) {
      const fields = `${calendarRequested ? 'contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }' : ''} ${config.show.includes('reviews') ? 'totalPullRequestReviewContributions' : ''}`;
      const query = `query PersonalProfile($login: String!, $from: DateTime!, $to: DateTime!) { user(login: $login) { contributionsCollection(from: $from, to: $to) { startedAt endedAt totalCommitContributions totalPullRequestContributions totalIssueContributions ${fields} } } }`;
      const value = profileCollection((await client.request(`${API_ORIGIN}/graphql`, { query, variables: { login: config.username, from: period.from, to: period.to } })).value, period);
      const provenance = { source: 'graphql', observedAt: period.to } as const;
      if (config.show.includes('commits')) metrics.commits = measuredMetric(count(value.totalCommitContributions), provenance);
      if (config.show.includes('prs')) metrics.prs = measuredMetric(count(value.totalPullRequestContributions), provenance);
      if (config.show.includes('issues')) metrics.issues = measuredMetric(count(value.totalIssueContributions), provenance);
      if (config.show.includes('reviews')) metrics.reviews = measuredMetric(count(value.totalPullRequestReviewContributions), provenance);
      if (calendarRequested) metrics.activity = measuredMetric(profileCalendar(value, period), provenance);
    }
    if (owned) repositories.push(...await ownedRepositories(client, config.username));
  } else {
    const kinds: RepositoryActivityKind[] = calendarRequested ? ['commits', 'pullRequests', 'issues'] : [
      ...(config.show.includes('commits') ? ['commits' as const] : []), ...(config.show.includes('prs') ? ['pullRequests' as const] : []), ...(config.show.includes('issues') ? ['issues' as const] : []),
    ];
    const totals = { commits: 0, prs: 0, issues: 0 };
    const days = Object.fromEntries(period.dates.map(date => [date, 0]));
    for (const name of config.effectiveRepositories) {
      repositories.push(repository((await client.request(`${API_ORIGIN}/repos/${name}`)).value, config.username, name));
      if (!kinds.length) continue;
      const result = await collectRepositoryActivity({ username: config.username, repository: name, includePrivate: true, token: options.token, excludeRepositories: [], window: period, kinds, ...(options.transport ? { transport: options.transport } : {}) });
      if (result.status !== 'complete' || !result.counts) throw new ActionError('Selected repository activity access or coverage is incomplete.');
      totals.commits = countValue(totals.commits + result.counts.commits);
      totals.prs = countValue(totals.prs + result.counts.pullRequests);
      totals.issues = countValue(totals.issues + result.counts.issues);
      if (calendarRequested) {
        if (!result.calendar) throw new ActionError('Selected repository calendar is incomplete.');
        for (const day of calendarValue(period, result.calendar).days) days[day.date] = countValue((days[day.date] ?? 0) + day.count);
      }
    }
    const provenance = { source: 'rest', observedAt: period.to } as const;
    if (config.show.includes('commits')) metrics.commits = measuredMetric(totals.commits, provenance);
    if (config.show.includes('prs')) metrics.prs = measuredMetric(totals.prs, provenance);
    if (config.show.includes('issues')) metrics.issues = measuredMetric(totals.issues, provenance);
    if (calendarRequested) metrics.activity = measuredMetric(calendarValue(period, days), provenance);
  }
  if (repositories.some(value => value.private === true && config.title.toLowerCase().includes(String(value.full_name).toLowerCase()))) throw new ActionError('Custom titles must not contain private repository identities.');
  await metadataMetrics(config, client, repositories, metrics, period);
  if (config.streakPeriod === 'all-time') {
    if (metrics.activity.status !== 'complete') throw new ActionError('Complete activity is required for historical streaks.');
    metrics.activityHistory = measuredMetric(await collectProfileHistory(config, period, metrics.activity.value, { token: options.token, includePrivate: true, ...(options.transport ? { transport: options.transport } : {}) }), { source: 'graphql', observedAt: period.to });
  }
  const policy = collectionAccessPolicy(config, { environment: 'personal', includePrivate: true, evidence: {
    publicOnly: false, publicProfile: profileActivity, privateProfile: profileActivity, privateOwnedRepositories: config.scope === 'profile' && owned,
    privateMergedPullRequests: profileMerged,
    verifiedRepositories: config.scope === 'repositories' ? config.effectiveRepositories : [],
  } });
  const snapshot = createDataSnapshot(config, policy, clock(), metrics);
  snapshot.period = period;
  return snapshot;
}
