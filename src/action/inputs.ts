import { CONFIG_SCHEMA, configurationFromActionInputs } from '../core/config.ts';
import type { NormalizedConfig } from '../core/config.ts';
import { personalInputOptions } from '../core/access.ts';
import type { GitHubCredential } from '../core/access.ts';

export interface ActionInputs {
  config: NormalizedConfig;
  includePrivate: boolean;
  output: string;
  credential: GitHubCredential | null;
}

export function readActionInputs(environment: Readonly<Record<string, string | undefined>>): ActionInputs {
  const common: Record<string, string> = {};
  for (const key of Object.keys(CONFIG_SCHEMA)) {
    const value = environment[`INPUT_${key.toUpperCase()}`]?.trim();
    if (value) common[key] = value;
  }
  const personal = personalInputOptions({
    ...common, token: environment.INPUT_TOKEN?.trim() ?? '',
    include_private: environment.INPUT_INCLUDE_PRIVATE?.trim() || 'false',
    output: environment.INPUT_OUTPUT?.trim() || 'assets/gitography.svg',
  });
  return { config: configurationFromActionInputs(personal.common), includePrivate: personal.includePrivate, output: personal.output, credential: personal.credential };
}
