import type { NormalizedConfig } from './config.ts';
import type { ActivityHistory, ActivityPeriod, CalendarValue } from './results.ts';
import { API_ORIGIN, count, createClient, object } from './github-client.ts';
import { profileCollection } from './profile-response.ts';
import { summarizeActivityDays } from './activity-stats.ts';

function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let time = Date.parse(from); time <= Date.parse(to); time += 86_400_000) dates.push(new Date(time).toISOString().slice(0, 10));
  return dates;
}

export async function collectProfileHistory(config: NormalizedConfig, period: ActivityPeriod, annual: CalendarValue, options: { token?: string; demo?: boolean; publicOnlyConfirmed?: boolean; includePrivate?: boolean; transport?: typeof fetch }): Promise<ActivityHistory> {
  if (config.scope !== 'profile' || config.streakPeriod !== 'all-time' || !config.show.includes('streaks')) throw new Error('Profile history configuration mismatch.');
  const endYear = new Date(period.to).getUTCFullYear();
  const annualCounts = new Map(annual.days.map(day => [day.date, day.count]));
  let firstYear = Number(period.from.slice(0, 4)) - 1;
  const days: CalendarValue['days'] = [];
  if (options.demo) {
    datesBetween(`${firstYear}-01-01T00:00:00Z`, period.to).forEach((date, index) => days.push({ date, count: annualCounts.get(date) ?? (index % 9 < 6 ? 1 : 0) }));
  } else {
    if (!options.token || (!options.includePrivate && options.publicOnlyConfirmed !== true)) throw new Error('Profile history requires an authorized profile credential.');
    const client = createClient({ username: config.username, token: options.token, ...(options.transport ? { transport: options.transport } : {}) });
    const lookup = object((await client.request(`${API_ORIGIN}/graphql`, { query: 'query ProfileHistoryYears($login: String!) { user(login: $login) { login createdAt contributionsCollection { contributionYears } } }', variables: { login: config.username } })).value);
    if ('errors' in lookup) throw new Error('Profile history lookup failed.');
    const user = object(object(lookup.data).user);
    if (typeof user.login !== 'string' || user.login.toLowerCase() !== config.username || typeof user.createdAt !== 'string' || !Number.isFinite(Date.parse(user.createdAt)) || Date.parse(user.createdAt) > Date.parse(period.to)) throw new Error('Invalid profile history identity.');
    const createdYear = new Date(user.createdAt).getUTCFullYear();
    const years = object(user.contributionsCollection).contributionYears;
    if (!Array.isArray(years) || years.some(year => !Number.isInteger(year) || year < 2005 || year > endYear) || new Set(years).size !== years.length) throw new Error('Invalid profile history years.');
    firstYear = Math.min(createdYear, ...years);
    if (firstYear < 2005 || endYear - firstYear >= 100) throw new Error('Profile history exceeds supported bounds.');
    for (let year = firstYear; year <= endYear; year++) {
      const from = `${year}-01-01T00:00:00.000Z`;
      const to = year === endYear ? period.to : `${year}-12-31T23:59:59.999Z`;
      const expected = datesBetween(from, to);
      const result = await client.request(`${API_ORIGIN}/graphql`, { query: 'query ProfileHistoryYear($login: String!, $from: DateTime!, $to: DateTime!) { user(login: $login) { contributionsCollection(from: $from, to: $to) { startedAt endedAt hasActivityInThePast contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }', variables: { login: config.username, from, to } });
      const collection = profileCollection(result.value, { from, to });
      if (typeof collection.hasActivityInThePast !== 'boolean' || (year === firstYear && collection.hasActivityInThePast)) throw new Error('Earlier profile activity could not be covered.');
      const calendar = object(collection.contributionCalendar);
      if (!Array.isArray(calendar.weeks)) throw new Error('Invalid historical calendar.');
      const counts = new Map<string, number>();
      const allowed = new Set(expected);
      for (const rawWeek of calendar.weeks) {
        const values = object(rawWeek).contributionDays;
        if (!Array.isArray(values)) throw new Error('Invalid historical dates.');
        for (const raw of values) {
          const value = object(raw);
          if (typeof value.date !== 'string' || !allowed.has(value.date) || counts.has(value.date)) throw new Error('Invalid or duplicate historical date.');
          counts.set(value.date, count(value.contributionCount));
        }
      }
      if (counts.size !== expected.length) throw new Error('Historical calendar coverage is incomplete.');
      const total = [...counts.values()].reduce((sum, value) => count(sum + value), 0);
      if (total !== count(calendar.totalContributions)) throw new Error('Historical calendar total mismatch.');
      for (const date of expected) days.push({ date, count: counts.get(date) ?? 0 });
    }
  }
  const historicalCounts = new Map(days.map(day => [day.date, day.count]));
  for (const day of annual.days) if ((historicalCounts.get(day.date) ?? 0) !== day.count) throw new Error('Historical and annual profile calendars are inconsistent.');
  return { ...summarizeActivityDays(days), from: `${firstYear}-01-01`, to: period.to };
}
