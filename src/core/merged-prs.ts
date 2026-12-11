import type { NormalizedConfig } from './config.ts';
import type { ActivityPeriod } from './results.ts';
import { countValue } from './results.ts';
import { API_ORIGIN, createClient, object, count } from './github-client.ts';
import type { GitHubClientOptions } from './github-client.ts';

const QUERY = `query MergedPullRequests($login: String!, $after: String) {
 user(login: $login) { login pullRequests(first: 100, after: $after, states: MERGED, orderBy: {field: UPDATED_AT, direction: DESC}) {
  totalCount pageInfo { hasNextPage endCursor }
  nodes { id number createdAt updatedAt mergedAt author { login } repository { nameWithOwner isPrivate } }
 } }
}`;

function instant(value: unknown): number {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new Error('Invalid merged pull request timestamp.');
  return Date.parse(value);
}
function repositoryName(value: unknown): string {
  if (typeof value !== 'string' || !/^[\w.-]+\/[\w.-]{1,100}$/.test(value) || ['.', '..'].includes(value.split('/')[1] ?? '')) throw new Error('Invalid merged pull request repository.');
  return value.toLowerCase();
}
function authoredBy(value: unknown, username: string): boolean {
  if (value === null) return false;
  const login = object(value).login;
  if (typeof login !== 'string' || !login) throw new Error('Invalid merged pull request author.');
  return login.toLowerCase() === username;
}

interface Options extends GitHubClientOptions { includePrivate: boolean }
// Authenticated profile callers establish credential scope separately. Repository callers
// validate each endpoint's identity and visibility here, never from token names.
export async function collectMergedPullRequests(config: NormalizedConfig, period: Pick<ActivityPeriod, 'from' | 'to'>, options: Options): Promise<number> {
  const from = instant(period.from), to = instant(period.to);
  if (from > to || typeof options.includePrivate !== 'boolean' || options.username !== config.username || (options.includePrivate && !options.token)) throw new Error('Invalid merged pull request collection context.');
  if (config.scope === 'profile' && !options.token) throw new Error('Merged profile pull requests require a verified credential.');
  const { token, ...clientOptions } = options;
  const client = createClient({ ...clientOptions, ...(token && (config.scope === 'profile' || options.includePrivate) ? { token } : {}) });
  let total = 0;
  const seen = new Set<string>();
  const seenIds = new Set<string>();
  const maxPages = options.maxPages ?? 10;
  if (config.scope === 'profile') {
    let cursor: string | null = null;
    const cursors = new Set<string>();
    let previousUpdated = Infinity;
    let expectedTotal: number | undefined;
    for (let page = 0; page < maxPages; page++) {
      const envelope = object((await client.request(`${API_ORIGIN}/graphql`, { query: QUERY, variables: { login: config.username, after: cursor } })).value);
      if ('errors' in envelope) throw new Error('Merged pull request query was incomplete.');
      const user = object(object(envelope.data).user);
      if (typeof user.login !== 'string' || user.login.toLowerCase() !== config.username) throw new Error('Merged pull request profile identity mismatch.');
      const connection = object(user.pullRequests);
      const countTotal = count(connection.totalCount);
      if (expectedTotal !== undefined && expectedTotal !== countTotal) throw new Error('Merged pull request collection changed during pagination.');
      expectedTotal = countTotal;
      if (!Array.isArray(connection.nodes) || connection.nodes.length > 100) throw new Error('Invalid merged pull request page.');
      const info = object(connection.pageInfo);
      if (typeof info.hasNextPage !== 'boolean') throw new Error('Invalid merged pull request pagination.');
      let beforeWindow = false;
      for (const raw of connection.nodes) {
        const node = object(raw);
        const repository = object(node.repository);
        const name = repositoryName(repository.nameWithOwner);
        if (typeof repository.isPrivate !== 'boolean' || (repository.isPrivate && !options.includePrivate)) throw new Error('Unexpected merged pull request visibility.');
        if (repository.isPrivate && config.title.toLowerCase().includes(name)) throw new Error('Custom titles must not contain private repository identities.');
        if (!authoredBy(node.author, config.username) || typeof node.id !== 'string' || !node.id || count(node.number) < 1) throw new Error('Merged pull request identity mismatch.');
        const key = `${name}:${node.number}`;
        if (seen.has(key) || seenIds.has(node.id)) throw new Error('Duplicate merged pull request during pagination.');
        seen.add(key);
        seenIds.add(node.id);
        const created = instant(node.createdAt), updated = instant(node.updatedAt), merged = instant(node.mergedAt);
        if (created > merged || merged > updated || updated > previousUpdated) throw new Error('Invalid merged pull request chronology.');
        previousUpdated = updated;
        if (updated < from) beforeWindow = true;
        if (merged >= from && merged <= to) total = countValue(total + 1);
      }
      if (seen.size > countTotal || (info.hasNextPage && (!connection.nodes.length || seen.size >= countTotal))) throw new Error('Inconsistent merged pull request page count.');
      if (!info.hasNextPage) {
        if (seen.size !== countTotal) throw new Error('Merged pull request coverage is incomplete.');
        return total;
      }
      // Since mergedAt <= updatedAt and pages descend by updatedAt, later pages
      // cannot contain an in-window merge after this boundary.
      if (beforeWindow) return total;
      if (typeof info.endCursor !== 'string' || !info.endCursor || cursors.has(info.endCursor)) throw new Error('Unsafe merged pull request cursor.');
      cursors.add(info.endCursor);
      cursor = info.endCursor;
    }
    throw new Error('Merged pull request page cap reached; complete totals are unavailable.');
  }
  for (const name of config.effectiveRepositories) {
    const root = `${API_ORIGIN}/repos/${name}`;
    const metadata = object((await client.request(root)).value);
    if (repositoryName(metadata.full_name) !== name || typeof metadata.private !== 'boolean' || (metadata.private && !options.includePrivate)) throw new Error('Merged pull request repository identity or visibility mismatch.');
    if (metadata.private && config.title.toLowerCase().includes(name)) throw new Error('Custom titles must not contain private repository identities.');
    const initial = new URL(`${root}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=1`);
    let next: string | null = initial.href;
    let page = 0;
    let previousUpdated = Infinity;
    while (next) {
      if (++page > maxPages) throw new Error('Merged pull request page cap reached; complete totals are unavailable.');
      const link = new URL(next);
      if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || (link.pathname !== initial.pathname && !/^\/repositories\/\d+\/pulls$/.test(link.pathname)) || link.searchParams.getAll('page').length !== 1 || link.searchParams.get('page') !== String(page)) throw new Error('Unsafe merged pull request pagination.');
      const url = new URL(initial);
      url.searchParams.set('page', String(page));
      const result = await client.request(url.href);
      if (!Array.isArray(result.value) || result.value.length > 100 || (result.next && !result.value.length)) throw new Error('Invalid merged pull request list.');
      let beforeWindow = false;
      for (const raw of result.value) {
        const item = object(raw);
        const number = count(item.number);
        if (number < 1 || item.state !== 'closed' || typeof item.url !== 'string' || item.url.toLowerCase() !== `${root}/pulls/${number}`) throw new Error('Merged pull request identity mismatch.');
        const base = object(object(item.base).repo);
        if (repositoryName(base.full_name) !== name || base.private !== metadata.private) throw new Error('Merged pull request base repository mismatch.');
        const key = `${name}:${number}`;
        if (seen.has(key)) throw new Error('Duplicate merged pull request during pagination.');
        seen.add(key);
        const created = instant(item.created_at), updated = instant(item.updated_at);
        if (created > updated || updated > previousUpdated) throw new Error('Invalid merged pull request chronology.');
        previousUpdated = updated;
        if (updated < from) beforeWindow = true;
        if (item.merged_at === null) continue;
        const merged = instant(item.merged_at);
        if (created > merged || merged > updated) throw new Error('Invalid merged pull request chronology.');
        if (authoredBy(item.user, config.username) && merged >= from && merged <= to) total = countValue(total + 1);
      }
      if (beforeWindow) break;
      next = result.next;
    }
  }
  return total;
}
