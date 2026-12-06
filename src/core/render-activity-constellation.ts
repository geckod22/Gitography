import type { NormalizedConfig } from './config.ts';
import type { CalendarValue } from './results.ts';
import { activityWeeks } from './activity-weeks.ts';
import { escapeSvg, formatCount } from './render.ts';

interface Star { date: string; count: number; index: number; week: number; hub: boolean; x: number; y: number }
const rounded = (value: number): number => Number(value.toFixed(2));
const noise = (index: number, channel: number): number => {
  const value = Math.sin(index * 12.9898 + channel * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

export function renderActivityConstellation(config: NormalizedConfig, calendar: CalendarValue, unit: string): string {
  const { accent, border, text } = config.colors;
  const animated = config.activityMotion === 'animated' && calendar.total > 0;
  const max = Math.max(...calendar.days.map(day => day.count), 1);
  const indices = new Map(calendar.days.map((day, index) => [day.date, index]));
  const stars: Star[] = [];
  for (const week of activityWeeks(calendar)) {
    const active = week.days.filter(day => day.count > 0);
    const strongest = active.reduce<typeof active[number] | undefined>((best, day) => !best || day.count > best.count ? day : best, undefined);
    const hubY = 190 + Math.sin(week.index * .175 - .6) * 16 + Math.sin(week.index * .47) * 6;
    for (const day of active) {
      const index = indices.get(day.date) ?? 0;
      const hub = day === strongest;
      stars.push({ ...day, index, week: week.index, hub,
        x: rounded(hub ? 28 + week.index * 10 : Math.max(28, Math.min(548, 28 + week.index * 10 + (noise(index, 1) - .5) * 7))),
        y: rounded(hub ? hubY : Math.max(154, Math.min(226, hubY + (noise(index, 2) - .5) * 28))) });
    }
  }
  const hubs = stars.filter(star => star.hub);
  const trace = hubs.map((star, index) => `${index ? 'L' : 'M'}${star.x} ${star.y}`).join(' ');
  const length = hubs.reduce((sum, star, index) => {
    const previous = hubs[index - 1];
    return previous ? sum + Math.hypot(star.x - previous.x, star.y - previous.y) : sum;
  }, 0);
  const keyframes: string[] = [];
  const nodes = stars.map(star => {
    const begin = 2.5 + star.index / 364 * 66;
    if (animated) keyframes.push(`@keyframes gitography-constellation-star-${star.index}{0%,${begin.toFixed(3)}%{opacity:0}${(begin + 4).toFixed(3)}%,86%{opacity:1}95%,100%{opacity:0}}`);
    const strength = star.count / max;
    const radius = rounded(.65 + strength * .95);
    const color = strength >= .75 ? config.theme === 'github-dark' ? 'f2dda4' : '806018' : star.hub ? text : accent;
    const today = star.index === calendar.days.length - 1;
    const sparkle = strength >= .75 ? `<path d="M${star.x - 2.5} ${star.y}h5M${star.x} ${star.y - 2.5}v5" stroke="#${color}" stroke-width=".45" opacity=".55"/>` : '';
    return `<g data-date="${star.date}" data-star-count="${star.count}" data-week="${star.week}"${star.hub ? ' data-week-highlight="true"' : ''}${animated ? ` class="gitography-constellation-star" style="animation-name:gitography-constellation-star-${star.index}"` : ''}><title>${escapeSvg(`${star.date}: ${formatCount(star.count)} ${unit}${today ? ' (partial day)' : ''}`)}</title><circle cx="${star.x}" cy="${star.y}" r="${radius * 3}" fill="#${accent}" opacity=".08"/>${sparkle}<circle cx="${star.x}" cy="${star.y}" r="${radius}" fill="#${color}" fill-opacity="${rounded(.4 + strength * .6)}"/><circle cx="${star.x}" cy="${star.y}" r=".35" fill="#${text}"/>${today ? `<circle cx="${star.x}" cy="${star.y}" r="${radius + 1.8}" fill="none" stroke="#${accent}" stroke-width=".6"/>` : ''}</g>`;
  }).join('');
  const branches = hubs.map(hub => stars.filter(star => star.week === hub.week && !star.hub).sort((a, b) => b.count - a.count || a.index - b.index).slice(0, 2).map(star => `<g${animated ? ` class="gitography-constellation-star" style="animation-name:gitography-constellation-star-${Math.max(star.index, hub.index)}"` : ''}><path d="M${hub.x} ${hub.y}L${star.x} ${star.y}" stroke="#${accent}" stroke-width=".45" opacity=".25"/></g>`).join('')).join('');
  const route = length ? `<path class="gitography-constellation-trace" d="${trace}" fill="none" stroke="#${accent}" stroke-width=".7" stroke-linejoin="round" opacity=".4" stroke-dasharray="${length}" stroke-dashoffset="0"/>` : '';
  const light = animated && length ? `<g class="gitography-constellation-light" aria-hidden="true" opacity="0"><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.035;.86;.95;1" dur="22s" repeatCount="indefinite"/><animateMotion path="${trace}" keyPoints="0;0;1;1" keyTimes="0;.03;.73;1" calcMode="linear" dur="22s" repeatCount="indefinite"/><circle r="6" fill="#${accent}" opacity=".1"/><circle r="3" fill="#${accent}" opacity=".3"/><circle r="1.3" fill="#${text}"/></g>` : '';
  const style = animated ? `<style>${keyframes.join('')}@keyframes gitography-constellation-trace{0%,3%{stroke-dashoffset:${length};opacity:0}4%{opacity:.4}73%,86%{stroke-dashoffset:0;opacity:.4}95%,100%{stroke-dashoffset:0;opacity:0}}.gitography-constellation-star,.gitography-constellation-trace{animation-duration:22s;animation-timing-function:linear;animation-iteration-count:infinite}.gitography-constellation-trace{animation-name:gitography-constellation-trace}@media(prefers-reduced-motion:reduce){.gitography-constellation-star,.gitography-constellation-trace{animation:none!important}.gitography-constellation-light{display:none}}</style>` : '';
  const dust = calendar.total ? Array.from({ length: 28 }, (_, index) => `<circle cx="${rounded(30 + noise(index, 3) * 518)}" cy="${rounded(152 + noise(index, 4) * 79)}" r=".4" fill="#${text}" opacity=".14"/>`).join('') : '';
  const empty = calendar.total === 0 ? `<text x="24" y="187" fill="#${text}" font-size="12">No activity in this period</text>` : '';
  return `${style}<rect x="24" y="147" width="532" height="92" rx="5" fill="#${border}" opacity=".12"/><g aria-hidden="true">${dust}${route}${branches}</g>${nodes}${light}${empty}`;
}
