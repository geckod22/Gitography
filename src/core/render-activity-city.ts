import type { NormalizedConfig } from './config.ts';
import type { CalendarValue } from './results.ts';
import { activityWeeks } from './activity-weeks.ts';
import { escapeSvg, formatCount } from './render.ts';

export function renderActivityCity(config: NormalizedConfig, calendar: CalendarValue, unit: string): string {
  const weeks = activityWeeks(calendar);
  const max = Math.max(...weeks.map(week => week.total), 1);
  const animated = config.activityMotion === 'animated' && calendar.total > 0;
  const dark = config.theme === 'github-dark';
  const { accent, border, text } = config.colors;
  const building = dark ? '354052' : 'bdc8d6';
  const warm = dark ? 'f5cb83' : '80580e';
  const keyframes: string[] = [];
  const buildings = weeks.map(week => {
    const from = week.days[0]?.date ?? '';
    const to = week.days.at(-1)?.date ?? '';
    const last = week === weeks.at(-1);
    const marker = last ? `<rect x="-.5" y="1" width="8.5" height="2.5" rx="1" fill="none" stroke="#${accent}" stroke-width=".6"/>` : '';
    const title = `${from} – ${to}: ${formatCount(week.total)} ${unit}${last ? ' (includes partial today)' : ''}`;
    const wrapper = `<g data-week-start="${from}" data-week-end="${to}" data-week-total="${week.total}" transform="translate(${24 + week.index * 10} 222)"><title>${escapeSvg(title)}</title>${marker}`;
    if (!week.total) return `${wrapper}</g>`;
    const height = 14 + week.total / max * 50;
    const rows = Math.max(2, Math.floor((height - 5) / 6));
    const begin = 2.5 + week.index / 52 * 56;
    if (animated) keyframes.push(`@keyframes gitography-city-rise-${week.index}{0%,${begin.toFixed(3)}%{transform:scale(1,.015)}${(begin + 8).toFixed(3)}%,86%{transform:scale(1,1)}98%,100%{transform:scale(1,.015)}}`);
    const windows = Array.from({ length: rows * 2 }, (_, index) => {
      const row = Math.floor(index / 2);
      const day = week.days[row % week.days.length];
      const lit = day && day.count > 0 && (index * 7 + week.index * 11) % 10 < 3 + Math.min(day.count, 7);
      const on = Math.min(82, begin + 7 + row / rows * 9 + index % 2 * 1.4);
      if (animated && lit) keyframes.push(`@keyframes gitography-city-window-${week.index}-${index}{0%,${on.toFixed(3)}%{opacity:.12}${(on + 2.5).toFixed(3)}%,86%{opacity:1}98%,100%{opacity:.12}}`);
      return `<rect x="${index % 2 ? 4.6 : 1.5}" y="${-height + 4 + row * 6}" width="1.4" height="2.2" rx=".3" fill="#${lit ? week.index % 6 === 0 ? accent : warm : border}" opacity="${lit ? 1 : .65}"${animated && lit ? ` class="gitography-city-window" style="animation-name:gitography-city-window-${week.index}-${index}"` : ''}/>`;
    }).join('');
    const roof = week.index % 7 === 0 ? `<path d="M2 ${-height}v-4h3.5v4" fill="#${building}"/><path d="M3.75 ${-height - 4}v-5" stroke="#${text}" stroke-width=".5"/><circle cx="3.75" cy="${-height - 9}" r=".65" fill="#${accent}"/>`
      : week.index % 4 === 0 ? `<path d="M0 ${-height}l3.75-4 3.75 4" fill="#${building}"/>` : '';
    return `${wrapper}<g data-building-height="${height}"${animated ? ` class="gitography-city-building" style="animation-name:gitography-city-rise-${week.index}"` : ''}><rect y="${-height}" width="7.5" height="${height}" rx=".6" fill="#${building}" stroke="#${text}" stroke-opacity=".35" stroke-width=".4"/>${roof}${windows}</g></g>`;
  }).join('');
  const stars = Array.from({ length: 20 }, (_, index) => `<circle cx="${38 + index * 79 % 493}" cy="${153 + index * 17 % 35}" r=".45" fill="#${text}" opacity=".18"/>`).join('');
  const backdrop = calendar.total ? Array.from({ length: 23 }, (_, index) => {
    const height = 8 + index * 13 % 22;
    return `<rect x="${26 + index * 23}" y="${222 - height}" width="19" height="${height}" fill="#${border}" opacity=".23"/>`;
  }).join('') : '';
  const cars = calendar.total ? `<g aria-hidden="true"><g transform="translate(100 0)"><g${animated ? ' class="gitography-city-car-forward"' : ''}><rect y="228" width="7" height="2.2" rx="1" fill="#${text}"/><circle cx="7" cy="229" r=".7" fill="#${warm}"/></g></g><g transform="translate(440 0)"><g${animated ? ' class="gitography-city-car-backward"' : ''}><rect y="234" width="7" height="2.2" rx="1" fill="#${accent}"/><circle cy="235" r=".7" fill="#${warm}"/></g></g></g>` : '';
  const style = animated ? `<style>${keyframes.join('')}.gitography-city-building,.gitography-city-window{animation-duration:20s;animation-timing-function:linear;animation-iteration-count:infinite;transform-origin:0 0}@keyframes gitography-city-car-forward{from{transform:translateX(-70px)}to{transform:translateX(440px)}}@keyframes gitography-city-car-backward{from{transform:translateX(100px)}to{transform:translateX(-410px)}}.gitography-city-car-forward{animation:gitography-city-car-forward 14s linear infinite}.gitography-city-car-backward{animation:gitography-city-car-backward 19s linear infinite}@media(prefers-reduced-motion:reduce){.gitography-city-building,.gitography-city-window,.gitography-city-car-forward,.gitography-city-car-backward{animation:none!important}}</style>` : '';
  const empty = calendar.total === 0 ? `<text x="24" y="187" fill="#${text}" font-size="12">No activity in this period</text>` : '';
  return `${style}<rect x="24" y="147" width="532" height="92" rx="5" fill="#${border}" opacity=".12"/><g aria-hidden="true">${stars}<path d="M532 153a5 5 0 1 0 4 8a5 5 0 0 1-4-8" fill="#${warm}" opacity=".65"/>${backdrop}</g>${buildings}<path d="M24 226H556" stroke="#${border}"/><path d="M24 232H556" stroke="#${border}" stroke-width=".6" stroke-dasharray="7 11"/>${cars}${empty}`;
}
