# CLI output and failure handling

The local CLI writes standalone and composed cards through `src/node/output.ts`. The default destination is `assets/gitography.svg`; `--output` accepts a local relative or absolute file path. Relative paths are resolved against the current working directory. An `.svg` extension is recommended but is not required by the writer.

## Validation and publication

Before collecting data, the CLI validates the path and performs a read-only filesystem preflight. It rejects blank/control-containing paths, directory destinations, symbolic-link destinations, nonregular files, and invalid existing ancestors. Windows device names, alternate data streams, invalid filename characters, and trailing dots/spaces are rejected. Existing parent directory links are followed as ordinary local filesystem paths; this CLI is not a workspace-containment sandbox. The Action additionally confines output to its checked-out workspace; see [ACTION.md](ACTION_INTERNALS.md).

After the complete SVG has been collected and rendered, the writer:

1. Creates missing parent directories and exclusively opens a unique `.gitography-<uuid>.tmp` file in the destination directory.
2. Writes UTF-8 content, flushes the file with `FileHandle.sync()`, and closes it.
3. Checks the destination type again and renames the complete temporary file over the destination.

The destination is never truncated, removed as a fallback, or written in place. Ordinary write/flush/close/rename failures preserve its previous bytes. Each execution cleans up only a temporary file that it successfully created; an exclusive-create collision never deletes another writer's file. If cleanup also fails, the error reports both failures without exposing raw filesystem errors. Missing parent directories may remain after a failed write.

New temporary/output files request mode `0600`, subject to platform permissions; replacement does not preserve the old inode's mode, ownership, timestamps, or other metadata. Generated output should be treated as an artifact rather than a metadata-preserving file update.

## Error behavior and limits

The CLI exits with status 2 for invalid input, collection/rendering failures, and output failures. Filesystem messages identify the failed operation and whether temporary cleanup also failed. No generated-success message is emitted until replacement succeeds. The preflight creates no directories or temporary files and does not spend GitHub requests on an already invalid destination; actual write permissions and locks are checked by the write/rename operations themselves.

On ordinary local filesystems, readers see the previous complete file or the newly published complete file. Concurrent writers have separate temporaries; the last successful rename wins. Windows can reject a competing rename or a locked/read-only destination, in which case that execution fails safely. There is no retry that deletes the destination to force replacement.

This is not a transaction across multiple files, an adversarial-filesystem isolation mechanism, or a guarantee of persistence after power loss. The parent directory is not fsynced. Forced termination can leave an owned temporary file behind; such files are never treated as valid output. Network and unusual filesystems may provide different rename/exclusive-create semantics. The second destination check reduces accidental replacement of changed types but does not eliminate concurrent path changes by other processes.

## Validation

Filesystem tests cover UTF-8 output, nested directories, replacing existing output, invalid paths, directory/link destinations, invalid ancestors, failures during directory creation/open/partial write/flush/close/rename, exclusive-create collisions, cleanup failures, concurrent writers, and destination-type changes before publication. The bundled CLI tests invalid-destination rejection before network access, preservation after invalid configuration, and preservation after a composed collection fails.

Reference: [Node.js filesystem documentation](https://nodejs.org/docs/latest-v24.x/api/fs.html).
