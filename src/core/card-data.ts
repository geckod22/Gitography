import type { NormalizedConfig } from './config.ts';
import { createActivityPeriod, createDataSnapshot, unavailableMetric, measuredMetric } from './results.ts';
import { collectMergedPullRequests } from './merged-prs.ts';
import { collectRepositoryReviews } from './reviewed-prs.ts';
import type { CollectedMetrics, DataSnapshot } from './results.ts';
import { collectPublicOverview, demoOverview } from './overview-data.ts';
import { collectProfileOverview } from './profile-overview.ts';
import { collectLanguages } from './language-data.ts';
import { collectCalendar } from './calendar-data.ts';

export interface CardCollectionOptions {
  demo?: boolean;
  token?: string;
  publicOnlyConfirmed?: boolean;
  transport?: typeof fetch;
  now?: () => Date;
}

export async function collectCard(config: NormalizedConfig, options: CardCollectionOptions = {}): Promise<DataSnapshot> {
  const clock = options.now ?? (() => new Date());
  const started = clock();
  const period = createActivityPeriod(started);
  // Every source uses the same cutoff even when collection crosses UTC midnight.
  const shared = { ...options, now: () => started };
  const metrics: CollectedMetrics = {
    stars: unavailableMetric(['not-requested']), commits: unavailableMetric(['not-requested']),
    prs: unavailableMetric(['not-requested']), issues: unavailableMetric(['not-requested']),
    languages: unavailableMetric(['not-requested']), activity: unavailableMetric(['not-requested']),
  };
  const overview = config.show.filter(key => key !== 'languages' && key !== 'activity' && key !== 'streaks' && key !== 'merged_prs').filter(key => key !== 'reviews' || config.scope === 'profile');
  const activity = config.show.includes('activity') || config.show.includes('streaks');
  if (!options.demo && config.scope === 'profile' && (overview.some(key => key !== 'stars') || activity || config.show.includes('merged_prs')) && (!options.token || options.publicOnlyConfirmed !== true)) {
    throw new Error('Profile collection requires GITOGRAPHY_TOKEN and --public-token-only confirmation.');
  }
  let repositoryCalendar: DataSnapshot | undefined;
  if (config.scope === 'repositories' && config.show.includes('reviews')) metrics.reviews = measuredMetric(options.demo ? 24 : await collectRepositoryReviews(config, period, { username: config.username, includePrivate: false, ...(options.transport ? { transport: options.transport } : {}) }), { source: 'rest', observedAt: period.to });
  if (config.show.includes('merged_prs')) metrics.merged_prs = measuredMetric(options.demo ? 27 : await collectMergedPullRequests(config, period, { username: config.username, includePrivate: false, ...(config.scope === 'profile' && options.token ? { token: options.token } : {}), ...(options.transport ? { transport: options.transport } : {}) }), { source: config.scope === 'profile' ? 'graphql' : 'rest', observedAt: period.to });
  if (overview.length) {
    const sectionConfig = { ...config, show: overview };
    const snapshot = options.demo ? demoOverview(sectionConfig, started)
      : config.scope === 'profile' ? await collectProfileOverview(sectionConfig, {
        ...shared, token: options.token, publicOnlyConfirmed: options.publicOnlyConfirmed === true,
      }) : await collectPublicOverview(sectionConfig, { ...shared, includeCalendar: activity });
    for (const key of overview) metrics[key] = snapshot.metrics[key] ?? unavailableMetric(['not-requested']);
    if (!options.demo && config.scope === 'repositories' && activity) repositoryCalendar = snapshot;
  }
  if (config.show.includes('languages')) {
    const snapshot = await collectLanguages({ ...config, show: ['languages'] }, shared);
    metrics.languages = snapshot.metrics.languages;
  }
  if (activity) {
    const snapshot = repositoryCalendar ?? await collectCalendar({ ...config, show: config.show.filter(key => key === 'activity' || key === 'streaks') }, shared);
    metrics.activity = snapshot.metrics.activity;
    if (snapshot.metrics.activityHistory) metrics.activityHistory = snapshot.metrics.activityHistory;
  }
  const snapshot = createDataSnapshot(config, {
    scope: config.scope, visibility: 'public', cache: 'public', anonymousProfileCounts: config.scope === 'profile',
  }, clock(), metrics, period);
  return snapshot;
}
