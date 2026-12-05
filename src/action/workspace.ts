import { lstat, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, sep, win32 } from 'node:path';
import { resolveOutputPath } from '../node/output.ts';
import { ActionError } from './errors.ts';

export interface WorkspaceOutput { workspace: string; target: string; outputPath: string }

export async function resolveWorkspaceOutput(workspaceInput: string | undefined, output: string): Promise<WorkspaceOutput> {
  if (!workspaceInput || !isAbsolute(workspaceInput)) throw new ActionError('GITHUB_WORKSPACE must identify an existing absolute workspace directory.');
  let workspace: string;
  try {
    workspace = await realpath(workspaceInput);
    if (!(await stat(workspace)).isDirectory()) throw new Error();
  } catch { throw new ActionError('GITHUB_WORKSPACE is unavailable or is not a directory.'); }
  const portable = output.replaceAll('\\', '/');
  if (isAbsolute(portable) || win32.isAbsolute(output) || /^[a-z]:/i.test(output) || portable.split('/').includes('..') || portable.endsWith('/') || ['.', '..'].includes(portable.split('/').at(-1) ?? '')) {
    throw new ActionError('Action output must be a relative file path inside the workspace without parent traversal.');
  }
  // Validate the original final component before path joining can normalize it away.
  resolveOutputPath(portable);
  const target = resolveOutputPath(join(workspace, portable));
  const outputPath = relative(workspace, target).split(sep).join('/');
  if (!outputPath || outputPath.startsWith('../') || isAbsolute(outputPath)) throw new ActionError('Action output must remain inside the workspace.');
  const result = { workspace, target, outputPath };
  await checkWorkspaceOutput(result);
  return result;
}

export async function checkWorkspaceOutput(output: WorkspaceOutput): Promise<void> {
  // Reject links even when they currently resolve inside the workspace.
  try {
    const root = await lstat(output.workspace);
    if (!root.isDirectory() || root.isSymbolicLink()) throw new Error();
  } catch { throw new ActionError('The workspace directory changed or is unavailable.'); }
  let current = output.workspace;
  const components = output.outputPath.split('/');
  for (const [index, component] of components.entries()) {
    current = join(current, component);
    try {
      const metadata = await lstat(current);
      const last = index === components.length - 1;
      if (metadata.isSymbolicLink() || (last ? !metadata.isFile() : !metadata.isDirectory())) {
        throw new ActionError('Action output cannot use symbolic links, junctions, or nonregular destinations.');
      }
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
      if (error instanceof ActionError) throw error;
      throw new ActionError('Could not verify workspace output containment.');
    }
  }
}
