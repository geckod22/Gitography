import type { NormalizedConfig } from './config.ts';
import { aggregateLanguages } from './languages.ts';
import { createDataSnapshot, measuredMetric, unavailableMetric, countValue } from './results.ts';
import type { DataSnapshot, LanguageBytes } from './results.ts';
import { publicRepositories } from './public-repositories.ts';
import { createClient, object, API_ORIGIN } from './github-client.ts';

export async function collectLanguages(config: NormalizedConfig, options: { demo?: boolean; transport?: typeof fetch; now?: () => Date } = {}): Promise<DataSnapshot> {
  const clock = options.now ?? (() => new Date());
  const started = clock();
  const lists: LanguageBytes[][] = [];
  const client = createClient({ username: config.username, ...(options.transport ? { transport: options.transport } : {}) });
  if (options.demo) lists.push([{ name: 'TypeScript', bytes: 5600 }, { name: 'Python', bytes: 2400 }, { name: 'JavaScript', bytes: 1200 }, { name: 'CSS', bytes: 800 }]);
  else {
    const repositories = await publicRepositories(config, client);
    const selected: string[] = [];
    for (const repo of repositories) {
      if (typeof repo.fork !== 'boolean') throw new Error('Invalid public language repository.');
      if (!repo.fork) selected.push(String(repo.full_name).toLowerCase());
    }
    if (selected.length > 100) throw new Error('Language request cap exceeded.');
    for (const name of selected) {
      const response = await client.request(`${API_ORIGIN}/repos/${name}/languages`);
      lists.push(Object.entries(object(response.value)).map(([language, bytes]) => {
        if (typeof bytes !== 'number') throw new Error('Invalid language byte count.');
        return { name: language, bytes: countValue(bytes) };
      }));
    }
  }
  const finished = clock();
  const snapshot = createDataSnapshot(config, { scope: config.scope, visibility: 'public', cache: 'public', anonymousProfileCounts: config.scope === 'profile' }, finished, {
    stars: unavailableMetric(['not-requested']), commits: unavailableMetric(['not-requested']), prs: unavailableMetric(['not-requested']), issues: unavailableMetric(['not-requested']),
    languages: measuredMetric(aggregateLanguages(lists, config.excludeLanguages), { source: 'rest', observedAt: started.toISOString() }), activity: unavailableMetric(['not-requested']),
  });
  return snapshot;
}
