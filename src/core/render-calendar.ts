import type { NormalizedConfig } from './config.ts';
import type { DataSnapshot } from './results.ts';
import { calendarValue } from './results.ts';
import { escapeSvg, formatCount } from './render.ts';
import { renderActivityPulse } from './render-activity-motion.ts';
import type { ActivityCell } from './render-activity-motion.ts';
import { renderActivityFirefly } from './render-activity-firefly.ts';
import { renderActivityGarden } from './render-activity-garden.ts';
import { renderActivityCity } from './render-activity-city.ts';
import { renderActivityConstellation } from './render-activity-constellation.ts';

export function renderCalendar(config: NormalizedConfig, snapshot: DataSnapshot, options: { demo?: boolean } = {}): string {
  if (config.scope !== snapshot.scope || config.username !== snapshot.username || config.show.length !== 1 || config.show[0] !== 'activity' ||
      snapshot.activityDefinition !== (config.scope === 'profile' ? 'github-profile-contributions' : 'selected-repository-activity')) throw new Error('Calendar configuration mismatch.');
  const metric = snapshot.metrics.activity;
  const complete = metric.status === 'complete';
  const calendar = complete ? calendarValue(snapshot.period, Object.fromEntries(metric.value.days.map(day => [day.date, day.count]))) : null;
  if (calendar && metric.status === 'complete' && calendar.total !== metric.value.total) throw new Error('Calendar total mismatch.');
  const { bg, text, accent, border } = config.colors;
  const scope = config.scope === 'profile' ? 'GitHub profile' : 'Selected repositories';
  const unit = config.scope === 'profile' ? 'contributions' : 'repository events';
  const garden = config.activityStyle === 'garden';
  const city = config.activityStyle === 'city';
  const weekly = garden || city;
  const constellation = config.activityStyle === 'constellation';
  const titles = { calendar: 'Activity calendar', pulse: 'Activity pulse', firefly: 'Activity firefly', garden: 'Activity garden', city: 'Activity city', constellation: 'Activity constellation' };
  const title = ['GitHub profile', 'Selected repositories'].includes(config.title) ? titles[config.activityStyle] : config.title;
  const nodes: string[] = [];
  const label = (x: number, y: number, value: string, size = 12, color = text, weight = 400): void => {
    nodes.push(`<text x="${x}" y="${y}" fill="#${color}" font-size="${size}" font-weight="${weight}">${escapeSvg(value)}</text>`);
  };
  nodes.push(`<rect x=".5" y=".5" width="579" height="349" rx="16" fill="#${bg}" stroke="#${border}"/>`);
  label(24, 37, [...title].length > 26 ? `${[...title].slice(0, 25).join('')}…` : title, 20, text, 600);
  label(24, 62, `@${config.username}`, 13);
  label(24, 89, scope, 12, accent, 600);
  label(24, 110, `${snapshot.period.dates[0]} – ${snapshot.period.dates.at(-1)} · UTC`);
  if (calendar) {
    const max = Math.max(...calendar.days.map(day => day.count), 1);
    const offset = new Date(`${calendar.days[0]?.date}T00:00:00Z`).getUTCDay();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const cells: ActivityCell[] = [];
    calendar.days.forEach((day, index) => {
      const slot = index + offset;
      const x = 24 + Math.floor(slot / 7) * 10;
      const y = 150 + slot % 7 * 12;
      cells.push({ x, y, count: day.count, date: day.date });
      // Only full month starts get labels, avoiding colliding labels at a partial edge.
      if (day.date.slice(8) === '01') label(x, 139, months[Number(day.date.slice(5, 7)) - 1] ?? '', 10);
      const opacity = day.count === 0 ? 0.5 : Math.ceil(day.count / max * 4) / 4;
      const today = index === calendar.days.length - 1;
      if (!weekly && !constellation) nodes.push(`<rect data-date="${day.date}" x="${x}" y="${y}" width="8" height="9" rx="2" fill="#${day.count ? accent : border}" fill-opacity="${opacity}"${today ? ` stroke="#${accent}" stroke-width="1"` : ''}><title>${day.date}: ${day.count} ${unit}${today ? ' (partial day)' : ''}</title></rect>`);
    });
    if (config.activityStyle === 'pulse') nodes.push(renderActivityPulse(config, cells));
    if (config.activityStyle === 'firefly') nodes.push(renderActivityFirefly(config, cells));
    if (garden) nodes.push(renderActivityGarden(config, calendar, unit));
    if (city) nodes.push(renderActivityCity(config, calendar, unit));
    if (constellation) nodes.push(renderActivityConstellation(config, calendar, unit));
    label(24, 254, `${formatCount(calendar.total)} ${unit} · 365 dates`, 12, text, 600);
    if (garden) label(390, 254, 'One plant per active week', 10);
    else if (city) label(375, 254, 'One building per active week', 10);
    else if (constellation) label(395, 254, 'One star per active day', 10);
    else {
      label(360, 254, 'Less', 10);
      for (let i = 0; i < 5; i++) nodes.push(`<rect x="${389 + i * 12}" y="245" width="8" height="9" rx="2" fill="#${i ? accent : border}" fill-opacity="${i ? i / 4 : 0.5}"/>`);
      label(454, 254, 'More', 10);
    }
  } else label(24, 187, `${garden ? 'Garden' : city ? 'City' : constellation ? 'Constellation' : 'Calendar'} unavailable · incomplete collection`);
  nodes.push(`<path d="M24 270H556" stroke="#${border}"/>`);
  label(24, 289, weekly ? 'Today is partial · outlined ground marks the last week' : constellation ? 'Today is partial · outlined star when active' : 'Today is partial · outlined cell', 10);
  label(24, 307, config.scope === 'profile' ? snapshot.visibility === 'private-authorized' ? 'Authorized profile calendar; repository events are not added.' : 'Includes anonymous counts already shared on the profile.' : 'Default-branch commits + PRs and issues opened.', 10);
  const observed = metric.provenance?.observedAt;
  const privateNote = snapshot.visibility === 'private-authorized' ? 'Private data enabled' : '';
  const visualDescription = config.activityStyle === 'pulse' ? 'One cell per UTC date. Light pulses are decorative; cell intensity represents daily activity. '
    : config.activityStyle === 'firefly' ? 'One cell per UTC date. A decorative firefly visits active days by week, alternating down and up. Its route is not a chronological replay; cell intensity represents daily activity. '
    : garden ? 'One plant per active Sunday-start week. Plant height and flowers reflect weekly totals relative to the busiest week. Boundary weeks include only dates within the period. Not a daily heatmap. '
    : city ? 'One building per active Sunday-start week. Height reflects weekly totals relative to the busiest week. Boundary weeks include only dates within the period. Windows, background buildings, moon, and cars are decorative. Not a daily heatmap. '
    : constellation ? 'One star per active UTC date. Size and brightness reflect daily activity relative to the busiest day. Lines link weekly highlights, not repository relationships. Star positions, background dust, and traveling light are decorative. ' : '';
  label(24, 331, `${privateNote || (options.demo ? 'Sample data' : 'Gitography')}${observed ? ` · Observed ${observed.slice(0, 10)} ${observed.slice(11, 16)} UTC` : ' · No complete data'}`, 10, accent, 600);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="350" viewBox="0 0 580 350" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(title)}</title><desc id="description">${escapeSvg(`${scope}. 365 UTC dates, today partial. ${privateNote} ${calendar ? `${calendar.total} ${unit}.` : 'Incomplete data; no calendar shown.'} ${visualDescription}${options.demo ? 'Fictional sample data.' : ''}`)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join('')}</g></svg>`;
}
