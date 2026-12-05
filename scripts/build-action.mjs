import { writeActionBundle } from './action-bundle.mjs';

await writeActionBundle();
process.stdout.write('Built action/index.cjs. Include this generated artifact with source changes.\n');
