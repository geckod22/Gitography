import { actionBundleMatches } from './action-bundle.mjs';

if (!await actionBundleMatches()) {
  process.stderr.write('Action bundle is missing or stale. Run npm run build:action and include action/index.cjs with the source changes.\n');
  process.exitCode = 1;
} else process.stdout.write('Action bundle matches its sources.\n');
