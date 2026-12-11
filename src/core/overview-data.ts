import { calendarValue, createActivityPeriod, createDataSnapshot, countValue, measuredMetric, unavailableMetric } from './results.ts';
import type { CollectedMetrics, DataSnapshot } from './results.ts';
import type { NormalizedConfig } from './config.ts';
import { collectionAccessPolicy } from './access.ts';
import { collectRepositoryActivity } from './repository-activity.ts';
import { createClient } from './github-client.ts';
import { publicRepositories } from './public-repositories.ts';

export function demoOverview(config: NormalizedConfig, now: Date): DataSnapshot {
  const provenance = { source: 'rest', observedAt: now.toISOString() } as const;
  const metrics: CollectedMetrics = {
    stars: measuredMetric(1284, provenance), commits: measuredMetric(642, provenance),
    prs: measuredMetric(38, provenance), issues: measuredMetric(16, provenance),
    ...(config.show.includes('merged_prs') ? { merged_prs: measuredMetric(27, provenance) } : {}),
    ...(config.show.includes('reviews') ? { reviews: measuredMetric(24, provenance) } : {}),
    languages: unavailableMetric(['not-requested']), activity: unavailableMetric(['not-requested']),
  };
  const policy = { scope: config.scope, visibility: 'public', cache: 'public', anonymousProfileCounts: config.scope === 'profile' } as const;
  return createDataSnapshot(config, policy, now, metrics);
}

// Public repository collection accepts no credentials or private-data opt-in.
export async function collectPublicOverview(config: NormalizedConfig, options: { transport?: typeof fetch; now?: () => Date; includeCalendar?: boolean } = {}): Promise<DataSnapshot> {
  if (config.scope !== 'repositories') throw new Error('Live collection currently requires scope=repositories. Use --demo for a profile preview.');
  const policy = collectionAccessPolicy(config, { environment: 'personal', includePrivate: false, evidence: null });
  const clock = options.now ?? (() => new Date());
  const started = clock();
  const window = createActivityPeriod(started);
  const client = createClient({ username: config.username, ...(options.transport ? { transport: options.transport } : {}) });
  const totals = { stars: 0, commits: 0, prs: 0, issues: 0 };
  const days = Object.fromEntries(window.dates.map(date => [date, 0]));
  const needsActivity = options.includeCalendar || config.show.some(key => ['commits', 'prs', 'issues'].includes(key));
  for (const metadata of await publicRepositories(config, client)) {
    const repository = String(metadata.full_name).toLowerCase();
    if (config.show.includes('stars')) {
      if (typeof metadata.stargazers_count !== 'number') throw new Error('Invalid public repository star count.');
      totals.stars = countValue(totals.stars + countValue(metadata.stargazers_count));
    }
    if (!needsActivity) continue;
    const activity = await collectRepositoryActivity({ username: config.username, repository, includePrivate: false, excludeRepositories: [], window, ...(options.transport ? { transport: options.transport } : {}) });
    if (activity.status !== 'complete' || !activity.counts) throw new Error('Public repository activity is incomplete. Previous output is preserved.');
    totals.commits = countValue(totals.commits + activity.counts.commits);
    totals.prs = countValue(totals.prs + activity.counts.pullRequests);
    totals.issues = countValue(totals.issues + activity.counts.issues);
    if (options.includeCalendar) {
      if (!activity.calendar) throw new Error('Public repository calendar is incomplete.');
      for (const day of calendarValue(window, activity.calendar).days) days[day.date] = countValue((days[day.date] ?? 0) + day.count);
    }
  }
  const provenance = { source: 'rest', observedAt: started.toISOString() } as const;
  const snapshot = createDataSnapshot(config, policy, clock(), {
    stars: config.show.includes('stars') ? measuredMetric(totals.stars, provenance) : unavailableMetric(['not-requested']), commits: config.show.includes('commits') ? measuredMetric(totals.commits, provenance) : unavailableMetric(['not-requested']),
    prs: config.show.includes('prs') ? measuredMetric(totals.prs, provenance) : unavailableMetric(['not-requested']), issues: config.show.includes('issues') ? measuredMetric(totals.issues, provenance) : unavailableMetric(['not-requested']),
    languages: unavailableMetric(['not-requested']), activity: options.includeCalendar ? measuredMetric(calendarValue(window, days), provenance) : unavailableMetric(['not-requested']),
  }, window);
  return snapshot;
}
