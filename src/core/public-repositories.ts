import type { NormalizedConfig } from './config.ts';
import { API_ORIGIN, object } from './github-client.ts';
import type { createClient } from './github-client.ts';

// Validate selection and visibility once, before any metric-specific filtering.
export async function publicRepositories(config: NormalizedConfig, client: ReturnType<typeof createClient>): Promise<Record<string, unknown>[]> {
  const repositories: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  const accept = (raw: unknown, expected?: string): void => {
    const repo = object(raw);
    if (repo.private !== false || typeof repo.full_name !== 'string' || !/^[\w.-]+\/[\w.-]{1,100}$/.test(repo.full_name) || ['.', '..'].includes(repo.full_name.split('/')[1] ?? '')) {
      throw new Error('Public repository visibility or identity mismatch.');
    }
    const name = repo.full_name.toLowerCase();
    if (expected ? name !== expected : name.split('/')[0] !== config.username) throw new Error('Unexpected repository ownership.');
    if (config.scope === 'profile' && (typeof object(repo.owner).login !== 'string' || String(object(repo.owner).login).toLowerCase() !== config.username)) throw new Error('Unexpected repository ownership.');
    if (seen.has(name)) throw new Error('Duplicate public repository; complete totals cannot be established.');
    seen.add(name);
    repositories.push(repo);
  };
  if (config.scope === 'repositories') {
    for (const name of config.effectiveRepositories) accept((await client.request(`${API_ORIGIN}/repos/${name}`)).value, name);
    return repositories;
  }
  const initial = new URL(`${API_ORIGIN}/users/${config.username}/repos?type=owner&sort=full_name&per_page=100&page=1`);
  let next: string | null = initial.href;
  const visited = new Set<string>();
  while (next) {
    if (visited.size >= 10) throw new Error('Public repository pagination limit reached; totals are incomplete.');
    const link = new URL(next);
    const page = link.searchParams.get('page') ?? '1';
    if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || link.searchParams.getAll('page').length > 1 ||
        (link.pathname !== initial.pathname && !/^\/user\/\d+\/repos$/.test(link.pathname)) ||
        !/^[1-9]\d*$/.test(page) || Number(page) !== visited.size + 1) throw new Error('Unsafe public repository pagination.');
    visited.add(page);
    // Retain the original filters even when GitHub uses a numeric canonical URL.
    const url = new URL(initial);
    url.searchParams.set('page', page);
    const result = await client.request(url.href);
    if (!Array.isArray(result.value)) throw new Error('Invalid public repository list.');
    for (const raw of result.value) accept(raw);
    next = result.next;
  }
  return repositories;
}
