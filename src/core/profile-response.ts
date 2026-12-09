import { object, count } from './github-client.ts';
import { calendarValue } from './results.ts';
import type { ActivityPeriod, CalendarValue } from './results.ts';

export function profileCollection(value: unknown, period: Pick<ActivityPeriod, 'from' | 'to'>): Record<string, unknown> {
  const envelope = object(value);
  if ('errors' in envelope) throw new Error('Profile query failed; partial data was rejected.');
  const collection = object(object(object(envelope.data).user).contributionsCollection);
  if (typeof collection.startedAt !== 'string' || typeof collection.endedAt !== 'string' || Date.parse(collection.startedAt) !== Date.parse(period.from) || Math.floor(Date.parse(collection.endedAt) / 1000) !== Math.floor(Date.parse(period.to) / 1000)) throw new Error('Profile period mismatch.');
  return collection;
}

export function profileCalendar(collection: Record<string, unknown>, period: ActivityPeriod): CalendarValue {
  const calendar = object(collection.contributionCalendar);
  if (!Array.isArray(calendar.weeks)) throw new Error('Invalid calendar weeks.');
  const counts: Record<string, number> = {};
  const dates = new Set(period.dates);
  for (const raw of calendar.weeks) {
    const days = object(raw).contributionDays;
    if (!Array.isArray(days)) throw new Error('Invalid calendar days.');
    for (const rawDay of days) {
      const day = object(rawDay);
      if (typeof day.date !== 'string' || !dates.has(day.date) || Object.hasOwn(counts, day.date)) throw new Error('Missing, duplicate, or invalid calendar date.');
      counts[day.date] = count(day.contributionCount);
    }
  }
  const result = calendarValue(period, counts);
  if (result.total !== count(calendar.totalContributions)) throw new Error('Inconsistent profile calendar.');
  return result;
}
