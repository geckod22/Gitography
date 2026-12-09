import type { NormalizedConfig } from './config.ts';
import type { DataSnapshot } from './results.ts';
import { activityStats } from './activity-stats.ts';
import { escapeSvg, formatCount } from './render.ts';

export function renderStreaks(config: NormalizedConfig, snapshot: DataSnapshot, options: { demo?: boolean } = {}): string {
  if (config.scope !== snapshot.scope || config.username !== snapshot.username || config.show.length !== 1 || config.show[0] !== 'streaks' ||
      snapshot.activityDefinition !== (config.scope === 'profile' ? 'github-profile-contributions' : 'selected-repository-activity')) throw new Error('Streak configuration mismatch.');
  const historical = config.streakPeriod === 'all-time';
  const history = historical && snapshot.metrics.activityHistory?.status === 'complete' ? snapshot.metrics.activityHistory.value : null;
  if ((historical && config.scope !== 'profile') || (history && history.to !== snapshot.period.to)) throw new Error('Historical activity period mismatch.');
  const calendar = snapshot.metrics.activity;
  const stats = calendar.status === 'complete' ? historical ? history : activityStats(snapshot.period, calendar.value) : null;
  const from = historical ? history?.from : snapshot.period.dates[0];
  const to = historical ? history?.to.slice(0, 10) : snapshot.period.dates.at(-1);
  const scope = config.scope === 'profile' ? 'GitHub profile' : 'Selected repositories';
  const periodLabel = historical ? 'Profile history' : 'Last 365 days';
  const defaultTitle = historical ? `Profile history${from && to ? ` · ${from.slice(0, 4)}–${to.slice(0, 4)}` : ''}` : 'Activity streaks';
  const title = ['GitHub profile', 'Selected repositories'].includes(config.title) ? defaultTitle : config.title;
  const { bg, text, accent, border } = config.colors;
  const nodes: string[] = [`<rect x=".5" y=".5" width="579" height="275" rx="16" fill="#${bg}" stroke="#${border}"/>`];
  const label = (x: number, y: number, value: string, size = 12, color = text, weight = 400): void => {
    nodes.push(`<text x="${x}" y="${y}" fill="#${color}" font-size="${size}" font-weight="${weight}">${escapeSvg(value)}</text>`);
  };
  label(24, 37, [...title].length > 32 ? `${[...title].slice(0, 31).join('')}…` : title, 20, text, 600);
  label(24, 62, `@${config.username}`, 13);
  label(24, 89, `${scope} · ${periodLabel}`, 12, accent, 600);
  label(24, 110, from && to ? `${from} – ${to} · UTC` : 'History unavailable · no annual fallback');
  const values = [stats?.activeDays, stats?.currentStreak, stats?.longestStreak];
  ['Active days', 'Current streak', 'Longest streak'].forEach((name, index) => {
    const value = values[index];
    label(24 + index * 178, 153, value === undefined ? '—' : formatCount(value), 29, text, 600);
    label(24 + index * 178, 175, name, 12);
  });
  nodes.push(`<path d="M24 190H556" stroke="#${border}"/>`);
  label(24, 210, 'Streaks measured in days · Today is partial', 10);
  label(24, 227, stats ? historical ? 'Accessible profile history · Current streak may end yesterday' : 'Within 365 dates · Not lifetime records · May end yesterday' : 'Streak statistics unavailable · incomplete collection', 10);
  const observed = historical ? snapshot.metrics.activityHistory?.provenance?.observedAt : calendar.provenance?.observedAt;
  label(24, 244, observed ? `Observed ${observed.slice(0, 10)} ${observed.slice(11, 16)} UTC` : 'No complete data', 10);
  const notes = [options.demo ? 'Sample data' : '', snapshot.visibility === 'private-authorized' ? 'Private data enabled' : ''].filter(Boolean).join(' · ');
  label(24, 262, notes || 'Gitography', 10, accent, 600);
  const description = `${scope}. ${periodLabel}${from && to ? ` from ${from} to ${to}` : ' unavailable'}. UTC, today partial. ${stats ? `Active days: ${stats.activeDays}. Current streak: ${stats.currentStreak} days${stats.currentThrough ? ` through ${stats.currentThrough}` : ''}. Longest streak: ${stats.longestStreak} days. ${historical ? 'Accessible GitHub profile contribution history.' : 'Bounded to the 365-date period, not lifetime records.'}` : 'Streak statistics unavailable.'} ${notes}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="276" viewBox="0 0 580 276" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(title)}</title><desc id="description">${escapeSvg(description)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join('')}</g></svg>`;
}
