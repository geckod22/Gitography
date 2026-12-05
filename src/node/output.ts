import * as fs from 'node:fs/promises';
import type { FileHandle } from 'node:fs/promises';
import { basename, dirname, join, parse, relative, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';

type OutputFileSystem = Pick<typeof fs, 'lstat' | 'stat' | 'mkdir' | 'open' | 'rename' | 'unlink'>;
const failures = {
  path: 'Provide a valid output file path.',
  inspect: 'Could not inspect the output destination.',
  type: 'The output destination must be a regular file or a new file, not a directory or symbolic link.',
  directory: 'Could not create the output directory.',
  open: 'Could not create a temporary output file.',
  write: 'Could not write the complete temporary output file.',
  sync: 'Could not flush the temporary output file.',
  close: 'Could not close the temporary output file.',
  replace: 'Could not replace the output file.',
} as const;
type OutputFailure = keyof typeof failures;

export class OutputError extends Error {
  readonly code: OutputFailure;
  constructor(code: OutputFailure, cleanupFailed = false) {
    super(`${failures[code]} Previous output was not replaced.${cleanupFailed ? ' Temporary-file cleanup also failed.' : ''}`);
    this.name = 'OutputError';
    this.code = code;
  }
}

function missing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

export function resolveOutputPath(input: unknown): string {
  if (typeof input !== 'string' || !input.trim() || [...input].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) || input.endsWith(sep) || (process.platform === 'win32' && input.endsWith('/'))) throw new OutputError('path');
  const target = resolve(input);
  if (target === dirname(target) || ['.', '..'].includes(basename(input))) throw new OutputError('path');
  if (process.platform === 'win32') {
    const components = relative(parse(target).root, target).split(/[\\/]/);
    if (/^\\\\[?.]\\/.test(input) || components.some(part => /[<>:"|?*]/.test(part) || /[. ]$/.test(part) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) throw new OutputError('path');
  }
  return target;
}

// Read-only preflight: invalid destinations fail before API calls or directory creation.
export async function checkOutputTarget(target: string, filesystem: OutputFileSystem = fs): Promise<void> {
  let metadata;
  try { metadata = await filesystem.lstat(target); }
  catch (error) {
    if (!missing(error)) throw new OutputError('inspect');
    // Windows can report ENOENT when an ancestor is a regular file.
    let parent = dirname(target);
    for (;;) {
      try {
        if (!(await filesystem.stat(parent)).isDirectory()) throw new OutputError('inspect');
        return;
      } catch (parentError) {
        if (!missing(parentError) || parent === dirname(parent)) throw new OutputError('inspect');
        parent = dirname(parent);
      }
    }
  }
  if (!metadata.isFile()) throw new OutputError('type');
}

export async function writeSvgAtomically(target: string, svg: string, filesystem: OutputFileSystem = fs, guard?: () => Promise<void>): Promise<void> {
  await guard?.();
  await checkOutputTarget(target, filesystem);
  const temporary = join(dirname(target), `.gitography-${randomUUID()}.tmp`);
  let handle: FileHandle | undefined;
  let owned = false;
  let stage: OutputFailure = 'directory';
  let failure: OutputFailure | undefined;
  let cleanupFailed = false;
  try {
    await filesystem.mkdir(dirname(target), { recursive: true });
    await guard?.();
    stage = 'open';
    handle = await filesystem.open(temporary, 'wx', 0o600);
    owned = true;
    stage = 'write';
    await handle.writeFile(svg, 'utf8');
    stage = 'sync';
    await handle.sync();
    stage = 'close';
    await handle.close();
    handle = undefined;
    // Recheck after generation/writing; never intentionally replace a symlink or directory.
    stage = 'inspect';
    await guard?.();
    await checkOutputTarget(target, filesystem);
    stage = 'replace';
    await filesystem.rename(temporary, target);
    owned = false;
  } catch (error) {
    failure = error instanceof OutputError ? error.code : stage;
  } finally {
    if (handle) {
      try { await handle.close(); } catch { cleanupFailed = true; }
    }
    if (owned) {
      try { await guard?.(); await filesystem.unlink(temporary); }
      catch (error) { if (!missing(error)) cleanupFailed = true; }
    }
  }
  if (failure) throw new OutputError(failure, cleanupFailed);
}
