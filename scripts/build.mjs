import { build } from 'esbuild';
import { writeActionBundle } from './action-bundle.mjs';

const common = {
  bundle: true,
  format: 'esm',
  target: 'es2022',
  sourcemap: true,
  logLevel: 'info',
};

// The neutral platform neither resolves Node modules nor injects polyfills.
// Build the core separately to check its transitive dependencies as well.
await build({
  ...common,
  entryPoints: ['src/core/index.ts'],
  outfile: 'dist/core/index.js',
  platform: 'neutral',
});

await build({
  ...common,
  entryPoints: ['src/node/cli.ts', 'src/action/index.ts'],
  outdir: 'dist',
  outbase: 'src',
  platform: 'node',
});
await writeActionBundle();
