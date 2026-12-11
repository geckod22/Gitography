import type { NormalizedConfig } from './config.ts';
import type { AccessPolicy } from './access.ts';
import type { ActivityStats } from './activity-stats.ts';

export const COLLECTION_ISSUES = {
  'not-requested': 'This metric was not requested.',
  'permission-denied': 'The credential cannot access all required data.',
  'rate-limited': 'The upstream API quota or rate limit was reached.',
  timeout: 'Data collection timed out.',
  'upstream-error': 'The upstream API failed.',
  'invalid-response': 'The upstream response could not be validated.',
  'pagination-limit': 'Data collection stopped before every page was retrieved.',
  'coverage-unknown': 'Complete data coverage could not be established.',
  'unsupported-metric': 'This metric is not available in the selected mode.',
} as const;
export type CollectionIssueCode = keyof typeof COLLECTION_ISSUES;
export type MetricSource = 'rest' | 'graphql';
export interface MetricProvenance { source: MetricSource; observedAt: string }
export type MetricResult<T> =
  { status: 'complete'; value: T; issues: []; provenance: MetricProvenance } |
  { status: 'partial'; value: T; issues: CollectionIssueCode[]; provenance: MetricProvenance } |
  { status: 'unavailable'; value: null; issues: CollectionIssueCode[]; provenance: null };

export interface ActivityPeriod {
  id: 'last-year'; timezone: 'UTC'; from: string; to: string;
  dates: string[]; todayPartial: true;
}
export function createActivityPeriod(now: Date): ActivityPeriod {
  const to = now.toISOString();
  const endDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const first = new Date(endDay - 364 * 86_400_000);
  let year = first.getUTCFullYear();
  let month = first.getUTCMonth() + 1;
  let day = first.getUTCDate();
  const dates: string[] = [];
  // Format each month prefix once instead of allocating/formatting 365 Date objects.
  while (dates.length < 365) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const lastDay = month === 2 ? (leap ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
    const isoYear = year >= 0 && year <= 9999 ? String(year).padStart(4, '0')
      : (year < 0 ? '-' : '+') + String(Math.abs(year)).padStart(6, '0');
    const prefix = `${isoYear}-${String(month).padStart(2, '0')}-`;
    for (; day <= lastDay && dates.length < 365; day++) dates.push((prefix + String(day).padStart(2, '0')).slice(0, 10));
    day = 1;
    if (++month === 13) { month = 1; year++; }
  }
  return { id: 'last-year', timezone: 'UTC', from: `${dates[0]}T00:00:00.000Z`, to, dates, todayPartial: true };
}

function timestamp(value: string): string {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new Error('Invalid result timestamp.');
  return new Date(value).toISOString();
}
function nonnegative(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Metric counts must be nonnegative safe integers.');
  return value;
}
function issues(codes: readonly CollectionIssueCode[], partial: boolean): CollectionIssueCode[] {
  if (!codes.length || codes.some(code => !Object.hasOwn(COLLECTION_ISSUES, code) || (partial && code === 'not-requested'))) {
    throw new Error('Invalid collection issue codes.');
  }
  return [...new Set(codes)];
}
export function unavailableMetric<T>(codes: readonly CollectionIssueCode[]): MetricResult<T> {
  return { status: 'unavailable', value: null, issues: issues(codes, false), provenance: null };
}
export function measuredMetric<T>(value: T, provenance: MetricProvenance, incomplete?: readonly CollectionIssueCode[]): MetricResult<T> {
  if (!['rest', 'graphql'].includes(provenance.source)) throw new Error('Invalid metric source.');
  const origin = { source: provenance.source, observedAt: timestamp(provenance.observedAt) };
  return incomplete === undefined
    ? { status: 'complete', value, issues: [], provenance: origin }
    : { status: 'partial', value, issues: issues(incomplete, true), provenance: origin };
}

export function countValue(value: number): number { return nonnegative(value); }
export interface LanguageBytes { name: string; bytes: number }
export function languageBytesValue(input: readonly LanguageBytes[]): LanguageBytes[] {
  const names = new Set<string>();
  return input.map(item => {
    if (typeof item.name !== 'string' || !item.name.trim() || [...item.name].some(char => char.charCodeAt(0) < 32) || names.has(item.name.toLowerCase())) {
      throw new Error('Invalid or duplicate language name.');
    }
    names.add(item.name.toLowerCase());
    return { name: item.name, bytes: nonnegative(item.bytes) };
  });
}
export interface CalendarValue { days: { date: string; count: number }[]; total: number }
export function calendarValue(period: ActivityPeriod, counts: Readonly<Record<string, number>>): CalendarValue {
  const keys = Object.keys(counts);
  const dates = new Set(period.dates);
  if (period.dates.length !== 365 || dates.size !== 365 || keys.length !== 365 || keys.some(date => !dates.has(date))) {
    throw new Error('A calendar must cover exactly the 365 period dates.');
  }
  const days = period.dates.map(date => ({ date, count: nonnegative(counts[date] ?? NaN) }));
  const total = days.reduce((sum, day) => nonnegative(sum + day.count), 0);
  return { days, total };
}

export interface ActivityHistory extends ActivityStats { from: string; to: string }
export interface CollectedMetrics {
  stars: MetricResult<number>;
  commits: MetricResult<number>;
  prs: MetricResult<number>;
  merged_prs?: MetricResult<number>;
  reviews?: MetricResult<number>;
  issues: MetricResult<number>;
  languages: MetricResult<LanguageBytes[]>;
  activity: MetricResult<CalendarValue>;
  activityHistory?: MetricResult<ActivityHistory>;
}
export interface DataSnapshot {
  schemaVersion: 1;
  username: string;
  scope: NormalizedConfig['scope'];
  activityDefinition: 'github-profile-contributions' | 'selected-repository-activity';
  visibility: AccessPolicy['visibility'];
  cache: AccessPolicy['cache'];
  collectedAt: string;
  period: ActivityPeriod;
  selectedRepositoryCount: number | null;
  status: 'complete' | 'partial' | 'unavailable';
  metrics: CollectedMetrics;
}

// Internal typed model builder, not a validator for raw JSON received from GitHub or cache.
export function createDataSnapshot(config: NormalizedConfig, policy: AccessPolicy, now: Date, metrics: CollectedMetrics, period: ActivityPeriod = createActivityPeriod(now)): DataSnapshot {
  if (config.scope !== policy.scope ||
      (policy.visibility === 'private-authorized' && policy.cache !== 'isolated-personal') ||
      (policy.visibility === 'public' && policy.cache !== 'public')) throw new Error('Snapshot access policy mismatch.');
  if (!Number.isFinite(Date.parse(period.to)) || Date.parse(period.to) > now.getTime()) throw new Error('Snapshot period is later than collection.');
  const requested: MetricResult<unknown>[] = config.show.map(section => section === 'streaks'
    ? config.streakPeriod === 'all-time' ? metrics.activityHistory ?? unavailableMetric(['not-requested']) : metrics.activity
    : metrics[section] ?? unavailableMetric(['not-requested']));
  for (const metric of Object.values(metrics)) {
    if (metric.provenance && Date.parse(metric.provenance.observedAt) > now.getTime()) throw new Error('Metric observation is later than snapshot collection.');
  }
  const anyValue = requested.some(metric => metric.status !== 'unavailable');
  const complete = requested.every(metric => metric.status === 'complete');
  return {
    schemaVersion: 1, username: config.username, scope: config.scope,
    activityDefinition: config.scope === 'profile' ? 'github-profile-contributions' : 'selected-repository-activity',
    visibility: policy.visibility, cache: policy.cache, collectedAt: now.toISOString(), period,
    selectedRepositoryCount: config.scope === 'repositories' ? config.effectiveRepositories.length : null,
    status: complete ? 'complete' : anyValue ? 'partial' : 'unavailable', metrics,
  };
}
