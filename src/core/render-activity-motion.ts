import type { NormalizedConfig } from './config.ts';

export interface ActivityCell {
  date: string;
  x: number;
  y: number;
  count: number;
}

// The measured heatmap is always present beneath this optional decorative layer.
// Unsupported CSS or reduced motion therefore leaves a complete static image.
export function renderActivityPulse(config: NormalizedConfig, cells: readonly ActivityCell[]): string {
  if (config.activityMotion === 'static' || !cells.some(cell => cell.count > 0)) return '';
  const { accent, text } = config.colors;
  const active = cells.filter(cell => cell.count > 0);
  const max = Math.max(...active.map(cell => cell.count), 1);
  const flashes = active.map(cell => {
    const delay = ((cell.x - 24) / 530 * 8).toFixed(4);
    const strength = (.35 + .65 * cell.count / max).toFixed(4);
    return `<g opacity="${strength}"><rect class="gitography-pulse-day" x="${cell.x}" y="${cell.y}" width="8" height="9" rx="2" fill="#${accent}" opacity="0" style="animation-delay:${delay}s"/><rect class="gitography-pulse-day" x="${cell.x + 2}" y="${cell.y + 2}" width="4" height="5" rx="1" fill="#${text}" opacity="0" style="animation-delay:${delay}s"/></g>`;
  }).join('');
  const trail = Array.from({ length: 10 }, (_, index) => `<path d="M${-index * 3} 147v87" stroke="#${accent}" stroke-width="3" opacity="${((10 - index) / 100).toFixed(2)}"/>`).join('');
  return `<style>@keyframes gitography-pulse-day{0%,18%,100%{opacity:0}2%{opacity:1}6%{opacity:.55}}@keyframes gitography-pulse-beam{0%{transform:translateX(24px);opacity:0}2%{opacity:.7}66.6667%{transform:translateX(554px);opacity:.7}70%,100%{transform:translateX(554px);opacity:0}}.gitography-pulse-day{animation:gitography-pulse-day 12s linear infinite}.gitography-pulse-beam{animation:gitography-pulse-beam 12s linear infinite}@media(prefers-reduced-motion:reduce){.gitography-pulse-motion{display:none}.gitography-pulse-day,.gitography-pulse-beam{animation:none}}</style><g class="gitography-pulse-motion" aria-hidden="true">${flashes}<g class="gitography-pulse-beam" opacity="0">${trail}<path d="M0 147v87" stroke="#${accent}" stroke-width="1"/></g></g>`;
}
