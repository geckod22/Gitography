import { parseArgs } from 'node:util';
import type { ParseArgsConfig } from 'node:util';
import { CONFIG_SCHEMA, normalizeConfiguration } from '../core/config.ts';
import { renderCard } from '../core/render-card.ts';
import { collectCard } from './card-data.ts';
import { checkOutputTarget, resolveOutputPath, writeSvgAtomically } from './output.ts';

try {
  const options: NonNullable<ParseArgsConfig['options']> = Object.fromEntries(Object.keys(CONFIG_SCHEMA).map(key => [key, { type: 'string' }]));
  options.demo = { type: 'boolean', default: false };
  options.help = { type: 'boolean', default: false };
  options.output = { type: 'string', default: 'assets/gitography.svg' };
  options['public-token-only'] = { type: 'boolean', default: false };
  const { values } = parseArgs({ options });
  if (values.help || process.argv.length === 2) {
    process.stdout.write('Gitography — local SVG generator\n\nDemo: npm run cli -- --demo --username=example\nLive public data: --username=example --scope=repositories --repositories=example/app\nCommon options: --theme, --title, --show, --bg, --text, --accent, --border, --exclude_repos\nActivity appearance: --activity_style=calendar|pulse|firefly|garden|city|constellation --activity_motion=animated|static --streak_period=last-year|all-time\nOutput: --output=assets/gitography.svg\nLive profile: load GITOGRAPHY_TOKEN and pass --public-token-only to confirm a credential without private access. Language card: --show=languages --language_layout=bars|compact|donut|pie|planetary|ribbons --language_motion=static|orbit|fill|flow|animated (orbit requires donut; flow requires bars or compact; fill supports bars/compact/donut/pie; animated requires planetary/ribbons; public data, no token). PRs reviewed: --show=reviews (each PR once in the last 365 UTC dates). Merged PRs: --show=merged_prs (authored PRs counted by merge date). Calendar: --show=activity. Streaks: --show=streaks with --streak_period=last-year|all-time (profile activity requires public token confirmation). Combine sections with --show=stars,commits,prs,merged_prs,reviews,issues,languages,activity,streaks in the desired order. Private data is not yet available.\n');
  } else {
    const common = Object.fromEntries(Object.entries(values).filter(([key]) => Object.hasOwn(CONFIG_SCHEMA, key)));
    const config = normalizeConfiguration(common);
    const target = resolveOutputPath(values.output);
    await checkOutputTarget(target);
    const demo = values.demo === true;
    const snapshot = await collectCard(config, { demo, publicOnlyConfirmed: values['public-token-only'] === true, ...(process.env.GITOGRAPHY_TOKEN ? { token: process.env.GITOGRAPHY_TOKEN } : {}) });
    const svg = renderCard(config, snapshot, { demo });
    await writeSvgAtomically(target, svg);
    process.stdout.write(`Generated ${demo ? 'sample' : `public ${config.scope}`} card: ${target}\n`);
  }
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : 'SVG generation failed.'}\n`);
  process.exitCode = 2;
}
