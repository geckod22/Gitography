import type { NormalizedConfig } from './config.ts';
import type { DataSnapshot } from './results.ts';
import { languageShares } from './languages.ts';
import { escapeSvg } from './render.ts';

const colors: Record<string, string> = { TypeScript: '3178c6', JavaScript: 'f1e05a', Python: '3572a5', Lua: '7070ee', HTML: 'e34c26', CSS: '886bd4', Rust: 'dea584', Go: '00add8', Other: '8b949e' };
export function renderLanguages(config: NormalizedConfig, snapshot: DataSnapshot, options: { demo?: boolean } = {}): string {
  if (config.scope !== snapshot.scope || config.username !== snapshot.username || config.show.length !== 1 || config.show[0] !== 'languages') throw new Error('Language renderer configuration mismatch.');
  const metric = snapshot.metrics.languages;
  // A partial denominator cannot establish trustworthy percentages.
  const shares = metric.status === 'complete' ? languageShares(metric.value) : [];
  const height = shares.length ? 218 + shares.length * 39 : 260;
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
  shares.forEach((item, index) => {
    const y = 139 + index * 39;
    label(24, y, [...item.name].length > 30 ? `${[...item.name].slice(0, 29).join('')}…` : item.name, 12, text, 600);
    label(500, y, `${item.percentage.toFixed(1)}%`, 12);
    nodes.push(`<rect x="24" y="${y + 9}" width="532" height="7" rx="3" fill="#${border}"/>`);
    if (item.percentage > 0) nodes.push(`<rect x="24" y="${y + 9}" width="${(532 * item.percentage / 100).toFixed(2)}" height="7" rx="3" fill="#${colors[item.name] ?? accent}"/>`);
  });
  if (!shares.length) label(24, 145, metric.status === 'complete' ? 'No language bytes after filters' : 'Language percentages unavailable');
  const footer = height - 60;
  nodes.push(`<path d="M24 ${footer - 16}H556" stroke="#${border}"/>`);
  label(24, footer, metric.provenance ? `Observed ${metric.provenance.observedAt.slice(0, 10)} · ${metric.provenance.observedAt.slice(11, 16)} UTC` : 'No complete data available', 10);
  label(24, footer + 18, 'Bytes describe repositories, not time or personal authorship.', 10);
  const privateNote = snapshot.visibility === 'private-authorized' ? 'Private data enabled' : '';
  label(24, footer + 37, [options.demo ? 'Sample data' : 'Gitography', privateNote, metric.status !== 'complete' ? 'Incomplete data' : null].filter(Boolean).join(' · '), 10, accent, 600);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="${height}" viewBox="0 0 580 ${height}" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(title)}</title><desc id="description">${escapeSvg(`${scope}. Current repository language bytes. Forks excluded. ${privateNote} ${shares.map(item => `${item.name}: ${item.percentage.toFixed(1)}%`).join('. ')} ${metric.status === 'complete' ? '' : 'Percentages unavailable because collection is incomplete.'}`)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join('')}</g></svg>`;
}
