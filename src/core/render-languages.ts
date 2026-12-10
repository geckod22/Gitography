import type { NormalizedConfig } from './config.ts';
import type { DataSnapshot } from './results.ts';
import { languageShares } from './languages.ts';
import { escapeSvg } from './render.ts';
import { languageMotion } from './render-language-motion.ts';
import { renderLanguageWorld } from './render-language-worlds.ts';

const colors: Record<string, string> = { TypeScript: '3178c6', JavaScript: 'f1e05a', Python: '3572a5', Lua: '7070ee', HTML: 'e34c26', CSS: '886bd4', Rust: 'dea584', Go: '00add8', Other: '8b949e' };
export function renderLanguages(config: NormalizedConfig, snapshot: DataSnapshot, options: { demo?: boolean } = {}): string {
  if (config.scope !== snapshot.scope || config.username !== snapshot.username || config.show.length !== 1 || config.show[0] !== 'languages') throw new Error('Language renderer configuration mismatch.');
  const metric = snapshot.metrics.languages;
  // A partial denominator cannot establish trustworthy percentages.
  const shares = metric.status === 'complete' ? languageShares(metric.value) : [];
  const compact = config.languageLayout === 'compact';
  const donut = config.languageLayout === 'donut';
  const worldLayout = config.languageLayout === 'planetary' || config.languageLayout === 'ribbons';
  const world = worldLayout && shares.length ? renderLanguageWorld(config, shares, name => colors[name] ?? config.colors.accent) : null;
  const motion = !worldLayout && shares.length ? languageMotion(config) : null;
  const radial = donut || config.languageLayout === 'pie';
  const height = shares.length ? worldLayout ? 500 : radial ? 402 : compact ? 246 + Math.ceil(shares.length / 2) * 28 : 218 + shares.length * 39 : 260;
  const { bg, text, accent, border } = config.colors;
  const nodes: string[] = [];
  const label = (x: number, y: number, value: string, size = 12, color = text, weight = 400): void => {
    nodes.push(`<text x="${x}" y="${y}" fill="#${color}" font-size="${size}" font-weight="${weight}">${escapeSvg(value)}</text>`);
  };
  const scope = config.scope === 'profile' ? 'GitHub profile' : 'Selected repositories';
  const title = config.title === 'GitHub profile' || config.title === 'Selected repositories' ? 'Repository languages' : config.title;
  nodes.push(`<rect x=".5" y=".5" width="579" height="${height - 1}" rx="16" fill="#${bg}" stroke="#${border}"/>`);
  label(24, 37, [...title].length > 26 ? `${[...title].slice(0, 25).join('')}…` : title, 20, text, 600);
  label(24, 62, `@${config.username}`, 13);
  label(24, 89, scope, 12, accent, 600);
  label(24, 110, 'Current language bytes · Forks excluded');
  if (world) nodes.push(world.svg);
  if (compact && shares.length) {
    const total = shares.reduce((sum, item) => sum + item.bytes, 0);
    let offset = 0;
    shares.forEach((item, index) => {
      const start = offset;
      offset = index === shares.length - 1 ? 532 : offset + 532 * item.bytes / total;
      const end = offset;
      // Round only the outside corners, without definition IDs in composed cards.
      const left = index === 0;
      const right = index === shares.length - 1;
      const radius = Math.min(9, (end - start) / 2);
      const path = `M${start + (left ? radius : 0)} 0H${end - (right ? radius : 0)}${right ? `Q${end} 0 ${end} 9Q${end} 18 ${end - radius} 18` : 'V18'}H${start + (left ? radius : 0)}${left ? `Q${start} 18 ${start} 9Q${start} 0 ${start + radius} 0` : 'V0'}Z`;
      const segment = `<path transform="translate(24 137)" d="${path}" fill="#${colors[item.name] ?? accent}"><title>${escapeSvg(item.name)}: ${item.percentage.toFixed(1)}%</title></path>`;
      nodes.push(motion ? motion.wrapSector(segment) : segment);
    });
    shares.forEach((item, index) => {
      const x = 24 + index % 2 * 274;
      const y = 185 + Math.floor(index / 2) * 28;
      nodes.push(`<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="#${colors[item.name] ?? accent}"/>`);
      const name = [...item.name].length > 20 ? `${[...item.name].slice(0, 19).join('')}…` : item.name;
      label(x + 19, y, name, 12, text, 600);
      nodes.push(`<text x="${x + 258}" y="${y}" fill="#${text}" font-size="12" text-anchor="end">${item.percentage.toFixed(1)}%</text>`);
    });
  }
  if (radial && shares.length) {
    const total = shares.reduce((sum, item) => sum + item.bytes, 0);
    const point = (angle: number, radius: number): string => `${142 + radius * Math.cos(angle)} ${226 + radius * Math.sin(angle)}`;
    let bytes = 0;
    shares.forEach((item, index) => {
      const start = -Math.PI / 2 + 2 * Math.PI * bytes / total;
      bytes += item.bytes;
      const end = index === shares.length - 1 ? 3 * Math.PI / 2 : -Math.PI / 2 + 2 * Math.PI * bytes / total;
      const large = end - start > Math.PI ? 1 : 0;
      // A complete circle needs two arcs; a single arc with coincident ends is empty.
      let path = shares.length === 1
        ? 'M142 143A83 83 0 1 1 142 309A83 83 0 1 1 142 143ZM142 171A55 55 0 1 1 142 281A55 55 0 1 1 142 171Z'
        : `M${point(start, 83)}A83 83 0 ${large} 1 ${point(end, 83)}L${point(end, 55)}A55 55 0 ${large} 0 ${point(start, 55)}Z`;
      if (!donut) path = shares.length === 1
        ? 'M142 143A83 83 0 1 1 142 309A83 83 0 1 1 142 143Z'
        : `M142 226L${point(start, 83)}A83 83 0 ${large} 1 ${point(end, 83)}Z`;
      const sector = `<path d="${path}" fill="#${colors[item.name] ?? accent}" fill-rule="evenodd"><title>${escapeSvg(item.name)}: ${item.percentage.toFixed(1)}%</title></path>`;
      nodes.push(motion ? motion.wrapSector(sector) : sector);
      const y = 154 + index * 27;
      nodes.push(`<circle cx="269" cy="${y - 4}" r="5" fill="#${colors[item.name] ?? accent}"/>`);
      const name = [...item.name].length > 24 ? `${[...item.name].slice(0, 23).join('')}…` : item.name;
      label(283, y, name, 12, text, 600);
      nodes.push(`<text x="548" y="${y}" fill="#${text}" font-size="12" text-anchor="end">${item.percentage.toFixed(1)}%</text>`);
    });
    if (motion) nodes.push(motion.center);
  }
  if (!compact && !radial && !worldLayout) shares.forEach((item, index) => {
    const y = 139 + index * 39;
    label(24, y, [...item.name].length > 30 ? `${[...item.name].slice(0, 29).join('')}…` : item.name, 12, text, 600);
    label(500, y, `${item.percentage.toFixed(1)}%`, 12);
    nodes.push(`<rect x="24" y="${y + 9}" width="532" height="7" rx="3" fill="#${border}"/>`);
    if (item.percentage > 0) {
      const bar = `<rect x="24" y="${y + 9}" width="${(532 * item.percentage / 100).toFixed(2)}" height="7" rx="3" fill="#${colors[item.name] ?? accent}"/>`;
      nodes.push(motion ? motion.wrapBar(bar) : bar);
    }
  });
  if (motion) nodes.push(motion.extra);
  if (!shares.length) label(24, 145, metric.status === 'complete' ? 'No language bytes after filters' : 'Language percentages unavailable');
  const footer = height - 60;
  nodes.push(`<path d="M24 ${footer - 16}H556" stroke="#${border}"/>`);
  label(24, footer, metric.provenance ? `Observed ${metric.provenance.observedAt.slice(0, 10)} · ${metric.provenance.observedAt.slice(11, 16)} UTC` : 'No complete data available', 10);
  label(24, footer + 18, 'Bytes describe repositories, not time or personal authorship.', 10);
  const privateNote = snapshot.visibility === 'private-authorized' ? 'Private data enabled' : '';
  label(24, footer + 37, [options.demo ? 'Sample data' : 'Gitography', privateNote, metric.status !== 'complete' ? 'Incomplete data' : null].filter(Boolean).join(' · '), 10, accent, 600);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="${height}" viewBox="0 0 580 ${height}" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(title)}</title><desc id="description">${escapeSvg(`${scope}. Current repository language bytes. Forks excluded. ${privateNote} ${shares.map(item => `${item.name}: ${item.percentage.toFixed(1)}%`).join('. ')} ${metric.status === 'complete' ? '' : 'Percentages unavailable because collection is incomplete.'}${motion?.description ?? world?.description ?? ''}`)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join('')}</g></svg>`;
}
