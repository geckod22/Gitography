// Shared, runtime-neutral GitHub transport. Credentials never appear in errors.
export const API_ORIGIN = 'https://api.github.com';
export const API_VERSION = '2026-03-10';

export class GitHubHttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`GitHub returned HTTP ${status}; no complete result is available.`);
    this.name = 'GitHubHttpError';
    this.status = status;
  }
}

export interface GitHubClientOptions {
  username: string;
  token?: string;
  perPage?: number;
  maxPages?: number;
  maxLanguageRequests?: number;
  transport?: typeof fetch;
  timeoutMs?: number;
}

export interface RequestMeasurement {
  resource: string;
  status: number;
  durationMs: number;
  limit: number | null;
  remaining: number | null;
  used: number | null;
  resetAt: string | null;
  retryAfter: string | null;
}

export function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Unexpected GitHub response shape.');
  }
  return value as Record<string, unknown>;
}

export function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('Unexpected GitHub count.');
  }
  return value;
}

function headerCount(headers: Headers, key: string): number | null {
  const value = headers.get(key);
  if (value === null || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

export function normalizeGitHubUsername(value: string): string {
  const username = value.trim();
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)) {
    throw new Error('Invalid GitHub username. Enter only the account name (for example, geckod22), without @ or a URL.');
  }
  return username;
}

function validateOptions(options: GitHubClientOptions): void {
  if (normalizeGitHubUsername(options.username) !== options.username) {
    throw new Error('GitHub username must not contain surrounding whitespace.');
  }
  if (!Number.isInteger(options.timeoutMs ?? 20_000) || (options.timeoutMs ?? 20_000) < 1 || (options.timeoutMs ?? 20_000) > 20_000) {
    throw new Error('GitHub timeout must be an integer between 1 and 20000 milliseconds.');
  }
  if (options.token && /[^\x21-\x7e]/.test(options.token)) throw new Error('Invalid GitHub credential format.');
  for (const [value, max] of [
    [options.perPage ?? 100, 100],
    [options.maxPages ?? 10, 100],
    [options.maxLanguageRequests ?? 10, 100],
  ]) {
    if (value === undefined || max === undefined || !Number.isInteger(value) || value < 1 || value > max) {
      throw new Error('GitHub request limits must be positive integers within the documented bounds.');
    }
  }
}

export function createClient(options: GitHubClientOptions): {
  measurements: RequestMeasurement[];
  readonly requestCount: number;
  request: (url: string, body?: unknown) => Promise<{ value: unknown; next: string | null; oauthScopes: string | null }>;
} {
  validateOptions(options);
  const measurements: RequestMeasurement[] = [];
  let requestCount = 0;
  return {
    measurements,
    get requestCount() { return requestCount; },
    async request(url, body) {
      const target = new URL(url);
      if (target.origin !== API_ORIGIN || target.username || target.password || target.hash) throw new Error('Refusing an unsafe GitHub API URL.');
      const started = performance.now();
      const headers = new Headers({
        accept: 'application/vnd.github+json',
        'user-agent': 'gitography',
        'x-github-api-version': API_VERSION,
      });
      if (options.token) headers.set('authorization', `Bearer ${options.token}`);
      if (body !== undefined) headers.set('content-type', 'application/json');
      let response: Response;
      requestCount++;
      try {
        response = await (options.transport ?? fetch)(url, {
          method: body === undefined ? 'GET' : 'POST',
          headers,
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          // Keep redirects manual; non-2xx responses are rejected below.
          redirect: 'manual',
          signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
        });
      } catch {
        // Never include raw transport errors, request headers, or response bodies in output.
        throw new Error('GitHub request failed or timed out; check network access and trusted certificates.');
      }
      const reset = headerCount(response.headers, 'x-ratelimit-reset');
      measurements.push({
        resource: response.headers.get('x-ratelimit-resource') ?? 'unknown',
        status: response.status,
        durationMs: Math.round(performance.now() - started),
        limit: headerCount(response.headers, 'x-ratelimit-limit'),
        remaining: headerCount(response.headers, 'x-ratelimit-remaining'),
        used: headerCount(response.headers, 'x-ratelimit-used'),
        resetAt: reset === null || reset > 8_640_000_000_000 ? null : new Date(reset * 1000).toISOString(),
        retryAfter: response.headers.get('retry-after'),
      });
      if (!response.ok) throw new GitHubHttpError(response.status);
      let value: unknown;
      try { value = await response.json(); } catch { throw new Error('GitHub returned invalid JSON.'); }
      const link = response.headers.get('link') ?? '';
      const nextLinks = [...link.matchAll(/<([^>]+)>\s*;\s*rel="([^"]+)"/g)]
        .filter(match => match[2]?.split(/\s+/).includes('next'));
      if (nextLinks.length > 1 || (/\bnext\b/.test(link) && !nextLinks.length)) throw new Error('Invalid GitHub pagination header.');
      const next = nextLinks[0]?.[1] ?? null;
      return { value, next, oauthScopes: response.headers.get('x-oauth-scopes') };
    },
  };
}
