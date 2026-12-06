import type { NormalizedConfig } from './config.ts';
import type { ActivityCell } from './render-activity-motion.ts';

const duration = '40s';
const time = (value: number): string => value.toFixed(5);

export function renderActivityFirefly(config: NormalizedConfig, cells: readonly ActivityCell[]): string {
  if (config.activityMotion === 'static') return '';
  // Use the actual Sunday-aligned columns, including partial boundary weeks.
  // A serpentine route visits each positive bucket once without altering the data.
  const active = cells.filter(cell => cell.count > 0).sort((a, b) => a.x - b.x ||
    (Math.round((a.x - 24) / 10) % 2 ? b.y - a.y : a.y - b.y));
  const first = active[0];
  if (!first) return '';
  let length = 0;
  const visits = active.map((cell, index) => {
    const previous = active[index - 1];
    if (previous) length += Math.hypot(cell.x - previous.x, cell.y - previous.y);
    return { ...cell, distance: length };
  });
  const path = visits.map((cell, index) => `${index ? 'L' : 'M'}${cell.x + 4} ${cell.y + 4.5}`).join(' ');
  const { accent, text } = config.colors;
  const max = Math.max(...active.map(cell => cell.count), 1);
  const afterglow = visits.map(cell => {
    const arrival = .06 + (length ? cell.distance / length : 0) * .8;
    const rest = (.12 + cell.count / max * .35).toFixed(4);
    const times = `0;${time(arrival - .012)};${time(arrival)};${time(arrival + .025)};.94;1`;
    return `<g data-activity-visit="${cell.date}"><rect x="${cell.x - 1}" y="${cell.y - 1}" width="10" height="11" rx="3" fill="#${accent}" opacity="0"><animate attributeName="opacity" values="0;0;.8;.08;.08;0" keyTimes="${times}" dur="${duration}" repeatCount="indefinite"/></rect><rect x="${cell.x + 1}" y="${cell.y + 1}" width="6" height="7" rx="2" fill="#${text}" opacity="0"><animate attributeName="opacity" values="0;0;.85;${rest};${rest};0" keyTimes="${times}" dur="${duration}" repeatCount="indefinite"/></rect></g>`;
  }).join('');
  const route = length ? `<path d="${path}" fill="none" stroke="#${accent}" stroke-width=".6" stroke-linejoin="round" opacity=".22" stroke-dasharray="${length}" stroke-dashoffset="${length}"><animate attributeName="stroke-dashoffset" values="${length};${length};0;0;${length}" keyTimes="0;.06;.86;.94;1" dur="${duration}" repeatCount="indefinite"/></path>` : '';
  const flight = length ? `<animateMotion path="${path}" rotate="auto" keyPoints="0;0;1;1" keyTimes="0;.06;.86;1" calcMode="linear" dur="${duration}" repeatCount="indefinite"/>` : '';
  // A separate translated wrapper anchors a single active day without a zero-length motion path.
  const anchor = length ? '' : ` transform="translate(${first.x + 4} ${first.y + 4.5})"`;
  return `<style>@media(prefers-reduced-motion:reduce){.gitography-firefly-motion{display:none}}</style><g class="gitography-firefly-motion" aria-hidden="true">${afterglow}${route}<g${anchor}><g opacity="0"><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.03;.9;.95;1" dur="${duration}" repeatCount="indefinite"/>${flight}<circle r="10" fill="#${accent}" opacity=".05"/><circle r="7" fill="#${accent}" opacity=".12"/><circle r="4.5" fill="#${accent}" opacity=".24"/><g><animateTransform attributeName="transform" type="scale" values="1 .45;1 1;1 .45" dur=".12s" repeatCount="indefinite"/><ellipse cx="-1.5" cy="-2.4" rx="2.8" ry="1.5" transform="rotate(28)" fill="#${text}" opacity=".7"/><ellipse cx="-1.5" cy="2.4" rx="2.8" ry="1.5" transform="rotate(-28)" fill="#${text}" opacity=".7"/></g><ellipse rx="2.7" ry="1.8" fill="#${accent}"/><circle cx="1.7" r="1.3" fill="#${text}"/></g></g></g>`;
}
