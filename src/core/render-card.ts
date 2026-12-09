import type { NormalizedConfig } from './config.ts';
import type { DataSnapshot } from './results.ts';
import { escapeSvg, renderOverview } from './render.ts';
import { renderLanguages } from './render-languages.ts';
import { renderCalendar } from './render-calendar.ts';
import { renderStreaks } from './render-streaks.ts';

// Consecutive counters share a panel; explicit section boundaries preserve show order.
export function cardSections(config: NormalizedConfig): NormalizedConfig['show'][] {
  const sections: NormalizedConfig['show'][] = [];
  for (const item of config.show) {
    const previous = sections.at(-1);
    if (item !== 'languages' && item !== 'activity' && item !== 'streaks' && previous && previous.every(key => key !== 'languages' && key !== 'activity' && key !== 'streaks')) previous.push(item);
    else sections.push([item]);
  }
  return sections;
}

export function renderCard(config: NormalizedConfig, snapshot: DataSnapshot, options: { demo?: boolean } = {}): string {
  const panels = cardSections(config).map(show => {
    const sectionConfig = { ...config, show };
    return show[0] === 'languages' ? renderLanguages(sectionConfig, snapshot, options)
      : show[0] === 'activity' ? renderCalendar(sectionConfig, snapshot, options)
      : show[0] === 'streaks' ? renderStreaks(sectionConfig, snapshot, options)
      : renderOverview(sectionConfig, snapshot, options);
  });
  // Keep existing standalone output, dimensions, and accessibility unchanged.
  if (panels.length === 1) return panels[0] ?? '';
  let height = 0;
  const nodes = panels.map((svg, index) => {
    const panelHeight = Number(svg.match(/height="(\d+)"/)?.[1]);
    if (!Number.isSafeInteger(panelHeight) || panelHeight < 1) throw new Error('Invalid section dimensions.');
    const y = height;
    height += panelHeight + (index < panels.length - 1 ? 12 : 0);
    // Only renderer-owned identifiers are rewritten, never user text or data.
    return svg.replace('<svg ', `<svg x="0" y="${y}" `)
      .replace('aria-labelledby="title description"', `aria-labelledby="section-${index}-title section-${index}-description"`)
      .replace('id="title"', `id="section-${index}-title"`)
      .replace('id="description"', `id="section-${index}-description"`);
  });
  const description = `${config.scope === 'profile' ? 'GitHub profile' : 'Selected repositories'}. Sections in order: ${config.show.join(', ')}. ${options.demo ? 'Fictional sample data.' : ''}`;
  // The outer image description retains each panel's already escaped metric summary.
  const summaries = panels.map(svg => svg.match(/<desc id="description">([\s\S]*?)<\/desc>/)?.[1] ?? '').join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="${height}" viewBox="0 0 580 ${height}" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(config.title)}</title><desc id="description">${escapeSvg(description)} ${summaries}</desc>${nodes.join('')}</svg>`;
}
