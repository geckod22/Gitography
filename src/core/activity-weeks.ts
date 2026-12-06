import type { CalendarValue } from './results.ts';

export interface ActivityWeek {
  index: number;
  days: CalendarValue['days'];
  total: number;
}

// Rendering aggregation only: never extend the validated 365-date period.
export function activityWeeks(calendar: CalendarValue): ActivityWeek[] {
  const first = calendar.days[0];
  if (!first) return [];
  const offset = new Date(`${first.date}T00:00:00Z`).getUTCDay();
  const weeks: ActivityWeek[] = [];
  calendar.days.forEach((day, index) => {
    const column = Math.floor((index + offset) / 7);
    let week = weeks.at(-1);
    if (!week || week.index !== column) {
      week = { index: column, days: [], total: 0 };
      weeks.push(week);
    }
    week.days.push({ ...day });
    week.total += day.count;
  });
  return weeks;
}
