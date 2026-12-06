import type { NormalizedConfig } from './config.ts';
import type { CalendarValue } from './results.ts';
import { activityWeeks } from './activity-weeks.ts';
import { escapeSvg, formatCount } from './render.ts';

export function renderActivityGarden(config: NormalizedConfig, calendar: CalendarValue, unit: string): string {
  const weeks = activityWeeks(calendar);
  const max = Math.max(...weeks.map(week => week.total), 1);
  const animated = config.activityMotion === 'animated' && calendar.total > 0;
  const dark = config.theme === 'github-dark';
  const stem = dark ? '76b994' : '397849';
  const leaf = dark ? '4a997c' : '4b8c5f';
  const { accent, border, text } = config.colors;
  const keyframes: string[] = [];
  const plants = weeks.map(week => {
    const from = week.days[0]?.date ?? '';
    const to = week.days.at(-1)?.date ?? '';
    const last = week === weeks.at(-1);
    const ground = `<ellipse cy="2" rx="3" ry="1.3" fill="#${border}"/>${last ? `<ellipse cy="2" rx="4" ry="2.3" fill="none" stroke="#${accent}" stroke-width=".7"/>` : ''}`;
    const title = `${from} – ${to}: ${formatCount(week.total)} ${unit}${last ? ' (includes partial today)' : ''}`;
    const wrapper = `<g data-week-start="${from}" data-week-end="${to}" data-week-total="${week.total}" transform="translate(${28 + week.index * 10} 233)"><title>${escapeSvg(title)}</title>${ground}`;
    if (!week.total) return `${wrapper}</g>`;
    const ratio = week.total / max;
    const height = 14 + ratio * 64;
    const bend = (week.index % 3 - 1) * 1.2;
    const bloom = ratio >= .65;
    const petal = ratio >= .85 ? dark ? 'f4d47c' : '9c6a14' : week.index % 3 === 0 ? accent : text;
    const begin = 3 + week.index / 52 * 57;
    if (animated) {
      keyframes.push(`@keyframes gitography-garden-grow-${week.index}{0%,${begin.toFixed(3)}%{transform:scale(1,.015)}${(begin + 5.5).toFixed(3)}%{transform:scale(1,1.035)}${(begin + 8).toFixed(3)}%,83%{transform:scale(1,1)}94%,100%{transform:scale(1,.015)}}`);
      if (bloom) keyframes.push(`@keyframes gitography-garden-flower-${week.index}{0%,${(begin + 4.5).toFixed(3)}%{opacity:0}${(begin + 8.5).toFixed(3)}%,83%{opacity:1}94%,100%{opacity:0}}`);
    }
    const leaves = [.3, .55, ...(height > 60 ? [.74] : [])].map((fraction, index) => {
      const side = (week.index + index) % 2 ? 1 : -1;
      const y = -height * fraction;
      return `<path d="M0 ${y} Q${side * 7} ${y - 9} ${side * 5} ${y - 3} Q${side * 3} ${y + 1} 0 ${y}" fill="#${index % 2 ? stem : leaf}"/>`;
    }).join('');
    const petals = Array.from({ length: 5 }, (_, index) => `<ellipse cy="-2.5" rx="1.5" ry="2.5" fill="#${petal}" transform="rotate(${index * 72})"/>`).join('');
    const flower = bloom ? `<g transform="translate(${bend} ${-height})"><g${animated ? ` class="gitography-garden-flower" style="animation-name:gitography-garden-flower-${week.index}"` : ''}>${petals}<circle r="1.3" fill="#${accent}"/></g></g>`
      : `<path d="M${bend} ${-height}q-4 -6 -5 -3q-1 4 5 3q4 -7 6 -4q1 4 -6 4" fill="#${stem}"/>`;
    return `${wrapper}<g data-plant="true"${animated ? ` class="gitography-garden-growth" style="animation-name:gitography-garden-grow-${week.index}"` : ''}><path d="M0 0 Q${-bend} ${-height * .48} ${bend} ${-height}" fill="none" stroke="#${stem}" stroke-width="1.1" stroke-linecap="round"/>${leaves}${flower}</g></g>`;
  }).join('');
  const style = animated ? `<style>${keyframes.join('')}.gitography-garden-growth,.gitography-garden-flower{animation-duration:18s;animation-timing-function:linear;animation-iteration-count:infinite;transform-origin:0 0}@media(prefers-reduced-motion:reduce){.gitography-garden-growth,.gitography-garden-flower{animation:none!important}}</style>` : '';
  const empty = calendar.total === 0 ? `<text x="24" y="187" fill="#${text}" font-size="12">No activity in this period</text>` : '';
  return `${style}<path d="M24 236H556" stroke="#${border}"/>${plants}${empty}`;
}
