import { constants } from 'node:fs';
import { lstat, open, readFile, realpath } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';
import { readActionInputs } from './inputs.ts';
import { ActionError, escapeCommandData } from './errors.ts';
import { checkWorkspaceOutput, resolveWorkspaceOutput } from './workspace.ts';
import { collectActionCard } from './data.ts';
import { renderCard } from '../core/render-card.ts';
import { escapeSvg } from '../core/render.ts';
import { writeSvgAtomically } from '../node/output.ts';

export async function runAction(environment: Readonly<Record<string, string | undefined>>, options: {
  transport?: typeof fetch; now?: () => Date; command?: (value: string) => void;
} = {}): Promise<{ outputPath: string; changed: boolean }> {
  if (environment.GITHUB_ACTIONS !== 'true') throw new ActionError('Gitography Action requires a GitHub Actions runner.');
  const secret = environment.INPUT_TOKEN?.trim() ?? '';
  const command = options.command ?? (value => { process.stdout.write(value); });
  if (secret) command(`::add-mask::${escapeCommandData(secret)}\n`);
  const inputs = readActionInputs(environment);
  const output = await resolveWorkspaceOutput(environment.GITHUB_WORKSPACE, inputs.output);
  if (secret && output.outputPath.includes(secret)) throw new ActionError('Output paths must not contain credentials.');
  const channel = environment.GITHUB_OUTPUT;
  if (!channel || !isAbsolute(channel)) throw new ActionError('GITHUB_OUTPUT must identify a separate existing runner command file.');
  let handle;
  try {
    // Compare canonical parents even when the destination file does not exist yet.
    const canonicalChannel = join(await realpath(dirname(channel)), basename(channel));
    if (relative(canonicalChannel, output.target) === '') throw new ActionError('GITHUB_OUTPUT must identify a separate existing runner command file.');
    if (!(await lstat(channel)).isFile()) throw new Error();
    handle = await open(channel, constants.O_WRONLY | constants.O_APPEND | (constants.O_NOFOLLOW ?? 0));
    const metadata = await handle.stat();
    if (!metadata.isFile() || metadata.nlink > 1) throw new Error();
  } catch (error) {
    await handle?.close().catch(() => {});
    if (error instanceof ActionError) throw error;
    throw new ActionError('The runner output command file is unavailable.');
  }
  try {
    let snapshot;
    try { snapshot = await collectActionCard(inputs.config, {
      includePrivate: inputs.includePrivate, token: secret,
      ...(options.transport ? { transport: options.transport } : {}), ...(options.now ? { now: options.now } : {}),
    }); } catch (error) {
      if (error instanceof ActionError) throw error;
      throw new ActionError('GitHub data collection failed. Previous output was preserved.');
    }
    const svg = renderCard(inputs.config, snapshot);
    if (secret && (svg.includes(secret) || svg.includes(escapeSvg(secret)))) throw new ActionError('Generated SVG must not contain credentials.');
    await checkWorkspaceOutput(output);
    let previous: Buffer | undefined;
    try { previous = await readFile(output.target); }
    catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw new ActionError('Could not read previous output.');
    }
    const changed = previous?.equals(Buffer.from(svg, 'utf8')) !== true;
    if (changed) await writeSvgAtomically(output.target, svg, undefined, () => checkWorkspaceOutput(output));
    else await checkWorkspaceOutput(output);
    await handle.writeFile(`output_path=${output.outputPath}\nchanged=${changed}\n`, 'utf8');
    return { outputPath: output.outputPath, changed };
  } finally { await handle.close(); }
}
