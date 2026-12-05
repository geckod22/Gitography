import { readFileSync } from 'node:fs';

// Strict, ordered replay. Never calls fetch or falls back to a real network.
export function fixtureTransport(name) {
  if (!/^[a-z-]+$/.test(name)) throw new Error('Invalid fixture name.');
  const scenario = JSON.parse(readFileSync(new URL(`../fixtures/github/${name}.json`, import.meta.url), 'utf8'));
  let cursor = 0;
  return {
    transport: async (url, init = {}) => {
      const expected = scenario.responses[cursor];
      if (!expected) throw new Error('Unexpected extra fixture request.');
      const target = new URL(url);
      if (target.origin !== 'https://api.github.com' || target.pathname !== expected.request.path || (init.method ?? 'GET') !== expected.request.method ||
          Object.entries(expected.request.query).some(([key, value]) => target.searchParams.get(key) !== value)) {
        throw new Error('Fixture request did not match its expected route, method, or query.');
      }
      cursor++;
      if (expected.failure === 'timeout') throw new DOMException('Synthetic timeout.', 'TimeoutError');
      return new Response(JSON.stringify(expected.body), { status: expected.status, headers: { 'content-type': 'application/json', ...expected.headers } });
    },
    assertExhausted() {
      if (cursor !== scenario.responses.length) throw new Error('Not all expected fixture requests were consumed.');
    },
  };
}
