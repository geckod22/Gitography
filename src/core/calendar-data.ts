import type { NormalizedConfig } from './config.ts';
import { calendarValue, countValue, createActivityPeriod, createDataSnapshot, measuredMetric, unavailableMetric } from './results.ts';
import type { CalendarValue, DataSnapshot } from './results.ts';
import { collectionAccessPolicy } from './access.ts';
import { profileCalendar, profileCollection } from './profile-response.ts';
import { API_ORIGIN, createClient } from './github-client.ts';
import { collectRepositoryActivity } from './repository-activity.ts';
import { collectProfileHistory } from './profile-history.ts';

const QUERY = `query Calendar($login: String!, $from: DateTime!, $to: DateTime!) {
 user(login: $login) { contributionsCollection(from: $from, to: $to) {
  startedAt endedAt contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
 } }
}`;

export async function collectCalendar(config: NormalizedConfig, options: {
  demo?: boolean; token?: string; publicOnlyConfirmed?: boolean; transport?: typeof fetch; now?: () => Date;
} = {}): Promise<DataSnapshot> {
  const clock = options.now ?? (() => new Date());
  const started = clock();
  const period = createActivityPeriod(started);
  const counts = Object.fromEntries(period.dates.map(date => [date, 0]));
  let validatedCalendar: CalendarValue | undefined;
  if (options.demo) period.dates.forEach((date, i) => { counts[date] = i % 7 < 5 ? (i * 17 % 11) : 0; });
  else if (config.scope === 'profile') {
    if (!options.token || options.publicOnlyConfirmed !== true) throw new Error('Profile calendar requires GITOGRAPHY_TOKEN and --public-token-only confirmation.');
    if ([...options.token].some(char => char.charCodeAt(0) < 33 || char.charCodeAt(0) > 126)) throw new Error('Invalid public credential format.');
    const client = createClient({ username: config.username, token: options.token, ...(options.transport ? { transport: options.transport } : {}) });
    const response = await client.request(`${API_ORIGIN}/graphql`, { query: QUERY, variables: { login: config.username, from: period.from, to: period.to } });
    validatedCalendar = profileCalendar(profileCollection(response.value, period), period);
  } else {
    for (const repository of config.effectiveRepositories) {
      const result = await collectRepositoryActivity({ username: config.username, repository, includePrivate: false, excludeRepositories: [], window: period, ...(options.transport ? { transport: options.transport } : {}) });
      if (result.status !== 'complete' || !result.calendar) throw new Error('Repository calendar collection is incomplete.');
      const validated = calendarValue(period, result.calendar);
      for (const day of validated.days) counts[day.date] = countValue((counts[day.date] ?? 0) + day.count);
    }
  }
  const policy = options.demo
    ? { scope: config.scope, visibility: 'public', cache: 'public', anonymousProfileCounts: config.scope === 'profile' } as const
    : collectionAccessPolicy(config, { environment: 'personal', includePrivate: false, evidence: config.scope === 'profile' ? {
      publicOnly: options.publicOnlyConfirmed === true, publicProfile: true, privateProfile: false, privateOwnedRepositories: false, verifiedRepositories: [],
    } : null });
  const calendar = validatedCalendar ?? calendarValue(period, counts);
  const history = config.streakPeriod === 'all-time' ? await collectProfileHistory(config, period, calendar, options) : null;
  const snapshot = createDataSnapshot(config, policy, clock(), {
    stars: unavailableMetric(['not-requested']), commits: unavailableMetric(['not-requested']), prs: unavailableMetric(['not-requested']), issues: unavailableMetric(['not-requested']), languages: unavailableMetric(['not-requested']),
    activity: measuredMetric(calendar, { source: config.scope === 'profile' && !options.demo ? 'graphql' : 'rest', observedAt: started.toISOString() }),
    ...(history ? { activityHistory: measuredMetric(history, { source: 'graphql', observedAt: period.to }) } : {}),
  }, period);
  return snapshot;
}
