export const THEMES = {
  'github-dark': { bg: '0d1117', text: 'c9d1d9', accent: '58a6ff', border: '30363d' },
  'github-light': { bg: 'ffffff', text: '1f2328', accent: '0969da', border: 'd0d7de' },
} as const;

export const CONFIG_SCHEMA = {
  username: { description: 'GitHub account login', default: null },
  scope: { description: 'Metric source', default: 'profile', values: ['profile', 'repositories'] },
  repositories: { description: 'Selected owner/name repositories', default: '', limit: 20 },
  exclude_repos: { description: 'Repositories excluded from every metric', default: '', limit: 20 },
  exclude_languages: { description: 'Languages excluded from byte totals', default: '', limit: 20 },
  period: { description: '365 UTC dates including partial today', default: 'last-year', values: ['last-year'] },
  theme: { description: 'Base color palette', default: 'github-dark', values: ['github-dark', 'github-light'] },
  language_layout: { description: 'Language panel layout', default: 'bars', values: ['bars', 'compact', 'donut', 'pie', 'planetary', 'ribbons'] },
  language_motion: { description: 'Language panel animation', default: 'static', values: ['static', 'orbit', 'fill', 'flow', 'animated'] },
  activity_style: { description: 'Activity panel appearance', default: 'calendar', values: ['calendar', 'pulse', 'firefly', 'garden', 'city', 'constellation'] },
  activity_motion: { description: 'Activity animation mode', default: 'animated', values: ['animated', 'static'] },
  streak_period: { description: 'Streaks panel period', default: 'last-year', values: ['last-year', 'all-time'] },
  bg: { description: 'Background override', default: null },
  text: { description: 'Text override', default: null },
  accent: { description: 'Accent override', default: null },
  border: { description: 'Border override', default: null },
  show: { description: 'Visible sections in order', default: 'stars,commits,prs,issues', values: ['stars', 'commits', 'prs', 'merged_prs', 'reviews', 'issues', 'languages', 'activity', 'streaks'] },
  title: { description: 'Plain-text custom heading', default: null, limit: 80 },
} as const;

// Initial supported exclusion vocabulary; do not guess aliases or accept unknown spellings.
export const SUPPORTED_LANGUAGES = ['C', 'C++', 'C#', 'CSS', 'Go', 'HTML', 'Java', 'JavaScript', 'Jupyter Notebook', 'Kotlin', 'Lua', 'PHP', 'Python', 'Ruby', 'Rust', 'Scala', 'Shell', 'Swift', 'TypeScript', 'Vue'] as const;
type Theme = keyof typeof THEMES;
type Section = typeof CONFIG_SCHEMA.show.values[number];
interface SharedConfig {
  username: string;
  period: 'last-year';
  timezone: 'UTC';
  theme: Theme;
  languageLayout: typeof CONFIG_SCHEMA.language_layout.values[number];
  languageMotion: typeof CONFIG_SCHEMA.language_motion.values[number];
  activityStyle: typeof CONFIG_SCHEMA.activity_style.values[number];
  activityMotion: typeof CONFIG_SCHEMA.activity_motion.values[number];
  streakPeriod: typeof CONFIG_SCHEMA.streak_period.values[number];
  colors: Record<'bg' | 'text' | 'accent' | 'border', string>;
  show: Section[];
  title: string;
  excludeLanguages: string[];
}
export type NormalizedConfig = SharedConfig & (
  { scope: 'profile'; repositories: []; excludeRepos: []; effectiveRepositories: [] } |
  { scope: 'repositories'; repositories: string[]; excludeRepos: string[]; effectiveRepositories: string[] }
);

export class ConfigurationError extends Error {
  readonly option: string;
  constructor(option: string, message: string) {
    super(message);
    this.name = 'ConfigurationError';
    this.option = option;
  }
}
function fail(option: string, message: string): never { throw new ConfigurationError(option, message); }
function login(value: string): boolean {
  return /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(value) && !value.includes('--');
}
function choice<T extends string>(option: string, value: string, values: readonly T[]): T {
  const match = values.find(item => item === value);
  return match ?? fail(option, `Unsupported value for ${option}.`);
}
function list(option: string, value: string, limit: number, normalize: (item: string) => string): string[] {
  if (!value.trim()) return [];
  const entries = value.split(',').map(item => {
    if (!item.trim()) fail(option, `Empty entries are not allowed in ${option}.`);
    return normalize(item.trim());
  });
  const distinct = [...new Set(entries)];
  if (distinct.length > limit) fail(option, `Too many entries in ${option}.`);
  return distinct;
}
function repo(option: string, value: string): string {
  const parts = value.split('/');
  if (parts.length !== 2 || !login(parts[0] ?? '') || !/^[\w.-]{1,100}$/.test(parts[1] ?? '') || parts[1] === '.' || parts[1] === '..') {
    fail(option, 'Use repository names in owner/name format.');
  }
  return value.toLowerCase();
}

export function normalizeConfiguration(input: Readonly<Record<string, unknown>>): NormalizedConfig {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(CONFIG_SCHEMA, key)) fail('configuration', 'Unknown or personal-only option in common configuration.');
    if (typeof value !== 'string') fail(key, `Expected a string for ${key}.`);
    values[key] = value.trim();
  }
  const username = (values.username ?? '').toLowerCase();
  if (!login(username)) fail('username', 'Provide a GitHub login without @ or a URL.');
  const scope = choice('scope', values.scope ?? CONFIG_SCHEMA.scope.default, CONFIG_SCHEMA.scope.values);
  const period = choice('period', values.period ?? CONFIG_SCHEMA.period.default, CONFIG_SCHEMA.period.values);
  const theme = choice('theme', values.theme ?? CONFIG_SCHEMA.theme.default, CONFIG_SCHEMA.theme.values);
  const languageLayout = choice('language_layout', values.language_layout ?? CONFIG_SCHEMA.language_layout.default, CONFIG_SCHEMA.language_layout.values);
  const languageMotion = choice('language_motion', values.language_motion ?? CONFIG_SCHEMA.language_motion.default, CONFIG_SCHEMA.language_motion.values);
  if (languageMotion === 'orbit' && languageLayout !== 'donut') fail('language_motion', 'Orbit requires language_layout=donut.');
  if (languageMotion === 'flow' && languageLayout !== 'bars' && languageLayout !== 'compact') fail('language_motion', 'Flow requires language_layout=bars or compact.');
  const worldLayout = languageLayout === 'planetary' || languageLayout === 'ribbons';
  if (languageMotion === 'animated' && !worldLayout) fail('language_motion', 'Animated language motion requires language_layout=planetary or ribbons.');
  if (languageMotion === 'fill' && worldLayout) fail('language_motion', 'Fill supports language_layout=bars, compact, donut or pie.');
  const activityStyle = choice('activity_style', values.activity_style ?? CONFIG_SCHEMA.activity_style.default, CONFIG_SCHEMA.activity_style.values);
  const activityMotion = choice('activity_motion', values.activity_motion ?? CONFIG_SCHEMA.activity_motion.default, CONFIG_SCHEMA.activity_motion.values);
  const streakPeriod = choice('streak_period', values.streak_period ?? CONFIG_SCHEMA.streak_period.default, CONFIG_SCHEMA.streak_period.values);
  const colors: SharedConfig['colors'] = { ...THEMES[theme] };
  for (const key of ['bg', 'text', 'accent', 'border'] as const) {
    const color = values[key];
    if (color !== undefined) {
      if (!/^[\da-f]{6}$/i.test(color)) fail(key, 'Colors require six hexadecimal digits without #.');
      colors[key] = color.toLowerCase();
    }
  }
  const show = list('show', values.show ?? CONFIG_SCHEMA.show.default, CONFIG_SCHEMA.show.values.length, item => choice('show', item, CONFIG_SCHEMA.show.values))
    .map(item => choice('show', item, CONFIG_SCHEMA.show.values));
  if (!show.length) fail('show', 'Select at least one visible section.');
  if (streakPeriod === 'all-time' && (scope !== 'profile' || !show.includes('streaks'))) fail('streak_period', 'All-time streaks require profile scope and streaks in show.');
  const title = values.title ?? (scope === 'profile' ? 'GitHub profile' : 'Selected repositories');
  if (!title || [...title].length > CONFIG_SCHEMA.title.limit || [...title].some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) fail('title', 'Use a plain-text title of 1–80 characters without control characters.');
  const excludeLanguages = list('exclude_languages', values.exclude_languages ?? '', 20, item =>
    SUPPORTED_LANGUAGES.find(name => name.toLowerCase() === item.toLowerCase()) ?? fail('exclude_languages', 'Unsupported language exclusion name.'));
  const shared = { username, period, timezone: 'UTC', theme, languageLayout, languageMotion, activityStyle, activityMotion, streakPeriod, colors, show, title, excludeLanguages } satisfies SharedConfig;
  if (scope === 'profile') {
    if (Object.hasOwn(values, 'repositories') || Object.hasOwn(values, 'exclude_repos')) fail('scope', 'Repository selection and exclusions require scope=repositories.');
    return { ...shared, scope, repositories: [], excludeRepos: [], effectiveRepositories: [] };
  }
  const repositories = list('repositories', values.repositories ?? '', 20, item => repo('repositories', item));
  if (!repositories.length) fail('repositories', 'Repository scope requires an explicit selection.');
  const excludeRepos = list('exclude_repos', values.exclude_repos ?? '', 20, item => repo('exclude_repos', item));
  if (excludeRepos.some(name => !repositories.includes(name))) fail('exclude_repos', 'Every excluded repository must belong to the selection.');
  const effectiveRepositories = repositories.filter(name => !excludeRepos.includes(name));
  if (!effectiveRepositories.length) fail('exclude_repos', 'Exclusions cannot remove the entire selection.');
  return { ...shared, scope, repositories, excludeRepos, effectiveRepositories };
}

// Accept only common inputs here. Personal credentials/output belong to separate adapters.
export function configurationFromActionInputs(inputs: Readonly<Record<string, unknown>>): NormalizedConfig {
  return normalizeConfiguration(inputs);
}
