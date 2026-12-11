import type { NormalizedConfig } from './config.ts';
import type { DataSnapshot } from './results.ts';
import { unavailableMetric } from './results.ts';

const countFormatter = new Intl.NumberFormat('en-US');
export function formatCount(value: number): string { return countFormatter.format(value); }

export function escapeSvg(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character] ?? character);
}
const labels = { stars: 'Stars', commits: 'Commits', prs: 'Pull requests', merged_prs: 'Merged PRs', reviews: 'PRs reviewed', issues: 'Issues' } as const;
type OverviewMetric = keyof typeof labels;
function isOverview(value: string): value is OverviewMetric { return Object.hasOwn(labels, value); }
function shorten(value: string, max: number): string {
  const points = [...value];
  return points.length > max ? `${points.slice(0, max - 1).join('')}…` : value;
}

export function renderOverview(config: NormalizedConfig, snapshot: DataSnapshot, options: { demo?: boolean } = {}): string {
  if (snapshot.scope !== config.scope || snapshot.username !== config.username || snapshot.activityDefinition !== (config.scope === 'profile' ? 'github-profile-contributions' : 'selected-repository-activity')) {
    throw new Error('Renderer configuration and data scope do not match.');
  }
  if (!config.show.every(isOverview)) throw new Error('Only overview metrics are supported by this renderer.');
  const width = 580;
  const height = 276;
  const { bg, text, accent, border } = config.colors;
  const scope = config.scope === 'profile' ? 'GitHub profile' : 'Selected repositories';
  const displayed = config.show.filter(isOverview);
  const resultFor = (key: OverviewMetric) => snapshot.metrics[key] ?? unavailableMetric<number>(['not-requested']);
  const allComplete = displayed.every(key => resultFor(key).status === 'complete');
  const notes = [options.demo ? 'Sample data' : null, snapshot.visibility === 'private-authorized' ? 'Private data enabled' : null, !allComplete ? 'Incomplete data' : null].filter(Boolean).join(' · ');
  const description = `${scope}. Last 365 days in UTC; today is partial. ${displayed.map(key => {
    const result = resultFor(key);
    return `${labels[key]}: ${result.status === 'unavailable' ? 'unavailable' : `${result.value}${result.status === 'partial' ? ' (partial sample)' : ''}`}`;
  }).join('. ')}. ${notes}${displayed.includes('merged_prs') ? '. Merged PRs are authored by the user and counted by merge date, across all target branches. Only visible PR records are included; anonymous private contribution counts are not added.' : ''}`;
  const reviewDescription = displayed.includes('reviews') ? ' PRs reviewed counts each PR once in the period, regardless of repeated reviews. Profile scope follows GitHub review contribution eligibility; repository scope uses submitted review dates, excluding pending reviews and standalone comments.' : '';
  const nodes: string[] = [];
  const line = (x: number, y: number, value: string, size = 12, color = text, weight = 400): void => {
    nodes.push(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="#${color}">${escapeSvg(value)}</text>`);
  };
  nodes.push(`<rect x=".5" y=".5" width="579" height="275" rx="16" fill="#${bg}" stroke="#${border}"/>`);
  nodes.push(`<path d="M24 28h4v12h-4zm8-6h4v18h-4zm8 10h4v8h-4z" fill="#${accent}"/>`);
  line(54, 38, shorten(config.title, 26), 20, text, 600);
  line(24, 62, `@${config.username}`, 13);
  line(24, 89, scope, 12, accent, 600);
  line(24, 109, 'Last 365 days · UTC');
  const column = 536 / displayed.length;
  displayed.forEach((key, index) => {
    const result = resultFor(key);
    const x = 24 + index * column;
    const value = result.status === 'unavailable' ? '—' : formatCount(result.value);
    const size = Math.min(29, Math.floor((column - 12) / Math.max([...value].length, 1) / 0.65));
    line(x, 153, value, Math.max(8, size), text, 600);
    line(x, 175, labels[key], 12, text, 600);
    line(x, 192, result.status === 'partial' ? 'Partial sample' : result.status === 'unavailable' ? 'Unavailable' : key === 'stars' ? 'Current' : key === 'merged_prs' ? 'By merge date' : key === 'reviews' ? 'Unique PRs' : key === 'commits' && config.scope === 'repositories' ? 'Default branch' : 'Last 365 days', 10);
  });
  nodes.push(`<path d="M24 204H556" stroke="#${border}"/>`);
  // Observation freshness is distinct from assembly time. Never label an older source fresh.
  const observed = displayed.flatMap(key => {
    const source = resultFor(key).provenance;
    return source ? [source.observedAt] : [];
  }).sort();
  const updated = observed[0];
  line(24, 223, updated ? `Oldest data: ${updated.slice(0, 10)} · ${updated.slice(11, 16)} UTC` : 'No data available', 10);
  line(24, 242, 'Today is partial', 10);
  line(24, 260, notes || 'Gitography', 10, accent, 600);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(config.title)}</title><desc id="description">${escapeSvg(description + reviewDescription)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join('')}</g></svg>`;
}
