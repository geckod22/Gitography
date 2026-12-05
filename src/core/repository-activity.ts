import { API_ORIGIN, createClient, object } from './github-client.ts';
import type { GitHubClientOptions } from './github-client.ts';
import type { ActivityPeriod } from './results.ts';
import { countValue } from './results.ts';

export type RepositoryActivityKind = 'commits' | 'pullRequests' | 'issues';

export interface RepositoryActivityOptions extends GitHubClientOptions {
  repository: string;
  includePrivate: boolean;
  excludeRepositories: string[];
  window: Pick<ActivityPeriod, 'from' | 'to' | 'dates'>;
  kinds?: readonly RepositoryActivityKind[];
}

export async function collectRepositoryActivity(options: RepositoryActivityOptions): Promise<{
  semantics: 'selected-repository-activity-not-profile-contributions';
  status: 'complete' | 'partial' | 'error';
  reason: string | null;
  excluded: boolean;
  counts: { commits: number; pullRequests: number; issues: number } | null;
  calendar: Record<string, number> | null;
  requestCount: number;
}> {
  if (!/^[\w.-]+\/[\w.-]+$/.test(options.repository)) throw new Error('Use owner/repository.');
  const kinds = new Set(options.kinds ?? ['commits', 'pullRequests', 'issues']);
  if (!kinds.size || [...kinds].some(kind => !['commits', 'pullRequests', 'issues'].includes(kind))) throw new Error('Invalid activity selection.');
  const base = { semantics: 'selected-repository-activity-not-profile-contributions' } as const;
  const empty = { commits: 0, pullRequests: 0, issues: 0 };
  const days = Object.fromEntries(options.window.dates.map(day => [day, 0]));
  if (options.excludeRepositories.some(name => name.toLowerCase() === options.repository.toLowerCase())) {
    return { ...base, status: 'complete', reason: null, excluded: true, counts: empty, calendar: days, requestCount: 0 };
  }
  const client = createClient(options);
  const root = `${API_ORIGIN}/repos/${options.repository.split('/').map(encodeURIComponent).join('/')}`;
  const counts = { ...empty };
  const seen = new Set<string>();
  let partial = false;
  const from = Date.parse(options.window.from);
  const to = Date.parse(options.window.to);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) throw new Error('Invalid activity interval.');
  const add = (kind: keyof typeof counts, id: unknown, time: unknown): void => {
    const validId = kind === 'commits' ? typeof id === 'string' && id.trim().length > 0
      : typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
    if (!validId || typeof time !== 'string') throw new Error('Malformed activity record.');
    const instant = Date.parse(time);
    if (!Number.isFinite(instant)) throw new Error('Malformed activity timestamp.');
    if (instant < from || instant > to) return;
    const key = `${kind}:${id}`;
    if (seen.has(key)) return;
    seen.add(key);
    const day = new Date(instant).toISOString().slice(0, 10);
    if (!Object.hasOwn(days, day)) throw new Error('Activity falls outside the calendar.');
    counts[kind] = countValue(counts[kind] + 1);
    days[day] = countValue((days[day] ?? 0) + 1);
  };
  const authoredByUser = (value: unknown): boolean => {
    if (value === null) return false;
    const login = object(value).login;
    if (typeof login !== 'string') throw new Error('Malformed activity author.');
    return login.toLowerCase() === options.username.toLowerCase();
  };
  const collect = async (route: 'commits' | 'pulls' | 'issues', parameters: Record<string, string>): Promise<void> => {
    const initial = new URL(`${root}/${route}`);
    for (const [key, value] of Object.entries(parameters)) initial.searchParams.set(key, value);
    initial.searchParams.set('per_page', String(options.perPage ?? 100));
    let next: string | null = initial.href;
    const visited = new Set<string>();
    while (next && visited.size < (options.maxPages ?? 10)) {
      const link = new URL(next);
      const page = link.searchParams.get('page') ?? '1';
      if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || link.searchParams.getAll('page').length > 1 ||
          (link.pathname !== initial.pathname && !new RegExp(`^/repositories/\\d+/${route}$`).test(link.pathname)) ||
          !/^[1-9]\d*$/.test(page) || Number(page) !== visited.size + 1) throw new Error('Unsafe activity pagination.');
      visited.add(page);
      const url = new URL(initial);
      url.searchParams.set('page', page);
      const result = await client.request(url.href);
      if (!Array.isArray(result.value)) throw new Error('Malformed activity list.');
      for (const raw of result.value) {
        const item = object(raw);
        if (route === 'commits') {
          // Count the primary GitHub-associated author; do not infer co-authors from messages.
          if (authoredByUser(item.author)) add('commits', item.sha, object(object(item.commit).committer).date);
        } else if (authoredByUser(item.user)) {
          // The issues endpoint also returns PRs; the separate pulls endpoint owns those.
          if (route === 'issues' && 'pull_request' in item) continue;
          add(route === 'pulls' ? 'pullRequests' : 'issues', item.number, item.created_at);
        }
      }
      next = result.next;
    }
    if (next) partial = true;
  };
  try {
    const metadata = object((await client.request(root)).value);
    if (typeof metadata.private !== 'boolean' || (kinds.has('commits') && (typeof metadata.default_branch !== 'string' || !metadata.default_branch)) ||
        typeof metadata.full_name !== 'string' || metadata.full_name.toLowerCase() !== options.repository.toLowerCase()) {
      throw new Error('Repository metadata did not match the selected repository.');
    }
    if (metadata.private && (!options.includePrivate || !options.token)) {
      throw new Error('Private activity requires an explicit opt-in and an authorized token.');
    }
    if (kinds.has('commits')) await collect('commits', { sha: String(metadata.default_branch), author: options.username, since: options.window.from, until: options.window.to });
    if (kinds.has('pullRequests')) await collect('pulls', { state: 'all', sort: 'created', direction: 'desc' });
    if (kinds.has('issues')) await collect('issues', { state: 'all', sort: 'created', direction: 'desc', creator: options.username });
    return {
      ...base, status: partial ? 'partial' : 'complete', reason: partial ? 'Activity page cap reached; exact totals are unavailable.' : null,
      excluded: false, counts: partial ? null : counts, calendar: partial || kinds.size !== 3 ? null : days, requestCount: client.requestCount,
    };
  } catch (error) {
    return { ...base, status: 'error', reason: error instanceof Error ? error.message : 'Repository activity failed.', excluded: false, counts: null, calendar: null, requestCount: client.requestCount };
  }
}
