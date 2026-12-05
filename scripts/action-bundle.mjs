import { build } from 'esbuild';
import { isBuiltin } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export const projectRoot = fileURLToPath(new URL('../', import.meta.url));
export const actionBundlePath = fileURLToPath(new URL('../action/index.cjs', import.meta.url));

export async function createActionBundle() {
  const result = await build({
    absWorkingDir: projectRoot,
    entryPoints: ['src/action/index.ts'],
    outfile: 'action/index.cjs',
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    sourcemap: false,
    metafile: true,
    write: false,
    logLevel: 'silent',
    legalComments: 'inline',
    banner: { js: '// Generated from src/action/index.ts. Do not edit; run npm run build:action.' },
  });
  for (const source of Object.keys(result.metafile.inputs)) {
    if (!/^src\/(core|node|action)\/.*\.ts$/.test(source.replaceAll('\\', '/'))) {
      throw new Error('The Action bundle contains unexpected inputs; review sources, dependencies, and licenses before distribution.');
    }
  }
  for (const output of Object.values(result.metafile.outputs)) {
    if (output.imports.some(item => !item.external || !isBuiltin(item.path))) throw new Error('The Action bundle must depend only on built-in Node modules at runtime.');
  }
  if (result.outputFiles.length !== 1) throw new Error('Expected one self-contained Action bundle.');
  return Buffer.from(result.outputFiles[0].contents);
}

export async function writeActionBundle() {
  const contents = await createActionBundle();
  await mkdir(dirname(actionBundlePath), { recursive: true });
  await writeFile(actionBundlePath, contents);
}

export async function actionBundleMatches(path = actionBundlePath) {
  const expected = await createActionBundle();
  try { return (await readFile(path)).equals(expected); }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
