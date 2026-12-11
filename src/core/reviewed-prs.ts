import type { NormalizedConfig } from './config.ts';
import type { ActivityPeriod } from './results.ts';
import type { GitHubClientOptions } from './github-client.ts';
import { API_ORIGIN, createClient, count, object } from './github-client.ts';
import { countValue } from './results.ts';

interface Options extends GitHubClientOptions { includePrivate: boolean }

// Review dates are not PR creation dates. Read every PR page rather than
// assuming that old PRs cannot receive new reviews. Never return capped totals.
export async function collectRepositoryReviews(config: NormalizedConfig, period: Pick<ActivityPeriod, 'from' | 'to'>, options: Options): Promise<number> {
  const from = Date.parse(period.from), to = Date.parse(period.to);
  if (config.scope !== 'repositories' || options.username !== config.username || typeof options.includePrivate !== 'boolean' || (options.includePrivate && !options.token) || !Number.isFinite(from) || !Number.isFinite(to) || from > to) throw new Error('Invalid review collection context.');
  const { token, ...clientOptions } = options;
  const client = createClient({ ...clientOptions, ...(options.includePrivate && token ? { token } : {}) });
  const maxPages = options.maxPages ?? 10;
  let requests = 0;
  const request = async (url: string) => {
    if (++requests > 1000) throw new Error('Review request cap reached; complete totals are unavailable.');
    return client.request(url);
  };
  async function* pages(initial: URL, numericPath: RegExp): AsyncGenerator<unknown[]> {
    let next: string | null = initial.href;
    let page = 0;
    while (next) {
      if (++page > maxPages) throw new Error('Review page cap reached; complete totals are unavailable.');
      const link = new URL(next);
      if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || (link.pathname !== initial.pathname && !numericPath.test(link.pathname)) || link.searchParams.getAll('page').length !== 1 || link.searchParams.get('page') !== String(page)) throw new Error('Unsafe review pagination.');
      const url = new URL(initial);
      url.searchParams.set('page', String(page));
      const result = await request(url.href);
      if (!Array.isArray(result.value) || result.value.length > 100 || (result.next && !result.value.length)) throw new Error('Invalid review collection page.');
      yield result.value;
      next = result.next;
    }
  }
  let total = 0;
  const ids = new Set<number>();
  for (const name of config.effectiveRepositories) {
    const root = `${API_ORIGIN}/repos/${name}`;
    const metadata = object((await request(root)).value);
    if (typeof metadata.full_name !== 'string' || metadata.full_name.toLowerCase() !== name || typeof metadata.private !== 'boolean' || (metadata.private && !options.includePrivate)) throw new Error('Review repository identity or visibility mismatch.');
    if (metadata.private && config.title.toLowerCase().includes(name)) throw new Error('Custom titles must not contain private repository identities.');
    const pulls = new Set<number>();
    const initial = new URL(`${root}/pulls?state=all&sort=created&direction=desc&per_page=100&page=1`);
    for await (const items of pages(initial, /^\/repositories\/\d+\/pulls$/)) for (const raw of items) {
      const item = object(raw), base = object(object(item.base).repo);
      const number = count(item.number);
      if (number < 1 || !['open', 'closed'].includes(String(item.state)) || typeof item.url !== 'string' || item.url.toLowerCase() !== `${root}/pulls/${number}` || typeof base.full_name !== 'string' || base.full_name.toLowerCase() !== name || base.private !== metadata.private || pulls.has(number)) throw new Error('Invalid or duplicate reviewed PR identity.');
      pulls.add(number);
      let reviewed = false;
      const reviews = new URL(`${root}/pulls/${number}/reviews?per_page=100&page=1`);
      const numericPath = new RegExp(`^/repositories/\\d+/pulls/${number}/reviews$`);
      for await (const records of pages(reviews, numericPath)) for (const record of records) {
        const review = object(record);
        const id = count(review.id);
        if (id < 1 || ids.has(id) || typeof review.pull_request_url !== 'string' || review.pull_request_url.toLowerCase() !== `${root}/pulls/${number}` || !['PENDING', 'APPROVED', 'CHANGES_REQUESTED', 'COMMENTED', 'DISMISSED'].includes(String(review.state))) throw new Error('Invalid or duplicate review identity.');
        ids.add(id);
        const author = review.user === null ? null : object(review.user).login;
        if (author !== null && (typeof author !== 'string' || !author)) throw new Error('Invalid review author.');
        if (review.state === 'PENDING') continue;
        if (typeof review.submitted_at !== 'string' || !Number.isFinite(Date.parse(review.submitted_at))) throw new Error('Invalid review submission date.');
        const submitted = Date.parse(review.submitted_at);
        if (typeof author === 'string' && author.toLowerCase() === config.username && submitted >= from && submitted <= to) reviewed = true;
      }
      if (reviewed) total = countValue(total + 1);
    }
  }
  return total;
}
