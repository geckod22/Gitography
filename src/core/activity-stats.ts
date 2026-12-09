import type { ActivityPeriod, CalendarValue } from './results.ts';
import { calendarValue } from './results.ts';

export interface ActivityStats {
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  currentThrough: string | null;
}

// Every statistic is bounded by the collected period, never a lifetime record.
export function activityStats(period: ActivityPeriod, calendar: CalendarValue): ActivityStats {
  if (calendar.days.length !== 365) throw new Error('Activity statistics require a complete calendar.');
  const validated = calendarValue(period, Object.fromEntries(calendar.days.map(day => [day.date, day.count])));
  if (validated.total !== calendar.total) throw new Error('Calendar total mismatch.');
  return summarizeActivityDays(validated.days);
}

// Internal calculation over a complete, validated, chronological daily sequence.
export function summarizeActivityDays(days: readonly CalendarValue['days'][number][]): ActivityStats {
  let activeDays = 0;
  let longestStreak = 0;
  let run = 0;
  for (const day of days) {
    if (day.count > 0) { activeDays++; run++; longestStreak = Math.max(longestStreak, run); }
    else run = 0;
  }
  // Partial today cannot break yesterday's streak before the UTC day ends.
  const end = days.length - (days.at(-1)?.count ? 1 : 2);
  let currentStreak = 0;
  for (let index = end; index >= 0 && (days[index]?.count ?? 0) > 0; index--) currentStreak++;
  return { activeDays, currentStreak, longestStreak, currentThrough: currentStreak ? days[end]?.date ?? null : null };
}
