import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { checkOutputTarget, resolveOutputPath, writeSvgAtomically } from '../src/node/output.ts';

const previous = '<svg>Previous complete file</svg>';
const next = '<svg>New complete file: café &amp; 日本語</svg>';
async function workspace(t) {
  const directory = await fs.mkdtemp(join(tmpdir(), 'gitography-output-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}
const fault = code => Object.assign(new Error('Synthetic upstream path or secret must not be exposed.'), { code });

test('atomic output creates parent directories, writes UTF-8 and replaces an existing file', async t => {
  const directory = await workspace(t);
  const target = join(directory, 'nested folder', 'card.svg');
  await checkOutputTarget(target);
  await writeSvgAtomically(target, previous);
  await writeSvgAtomically(target, next);
  assert.equal(await fs.readFile(target, 'utf8'), next);
  assert.deepEqual(await fs.readdir(dirname(target)), ['card.svg']);
});

test('path validation rejects blank, control, directory and platform-specific device paths', () => {
  for (const value of [undefined, '', '   ', 'card\0.svg', 'card\n.svg', join(tmpdir(), 'folder') + '/', 'missing-folder/.', 'folder/..']) assert.throws(() => resolveOutputPath(value), /valid output/);
  if (process.platform === 'win32') for (const value of ['NUL.svg', 'CON', 'assets/card.svg:stream', 'card?.svg', 'card.svg ', '\\\\?\\C:\\card.svg']) assert.throws(() => resolveOutputPath(value), /valid output/);
  assert.equal(resolveOutputPath('assets/card.svg'), join(process.cwd(), 'assets', 'card.svg'));
});

test('directories and symbolic links are rejected without modifying their contents', async t => {
  const directory = await workspace(t);
  const destination = join(directory, 'destination');
  await fs.mkdir(destination);
  await fs.writeFile(join(destination, 'keep.txt'), previous);
  await assert.rejects(writeSvgAtomically(destination, next), /regular file/);
  const link = join(directory, 'linked.svg');
  await fs.symlink(destination, link, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(writeSvgAtomically(link, next), /symbolic link/);
  assert.equal(await fs.readFile(join(destination, 'keep.txt'), 'utf8'), previous);
  assert.equal((await fs.lstat(link)).isSymbolicLink(), true);
});

test('a file used as a parent and inaccessible destination fail during read-only preflight', async t => {
  const directory = await workspace(t);
  const parent = join(directory, 'file.svg');
  await fs.writeFile(parent, previous);
  await assert.rejects(checkOutputTarget(join(parent, 'card.svg')), /inspect/);
  await assert.rejects(checkOutputTarget(parent, { ...fs, lstat: async () => { throw fault('EACCES'); } }), /inspect/);
  assert.equal(await fs.readFile(parent, 'utf8'), previous);
});

for (const stage of ['directory', 'open', 'write', 'sync', 'close', 'replace']) {
  test(`${stage} failure preserves old bytes and removes only owned temporary files`, async t => {
    const directory = await workspace(t);
    const target = join(directory, 'card.svg');
    await fs.writeFile(target, previous);
    const filesystem = { ...fs };
    if (stage === 'directory') filesystem.mkdir = async () => { throw fault('EACCES'); };
    else if (stage === 'replace') filesystem.rename = async () => { throw fault('EPERM'); };
    else if (stage === 'open') filesystem.open = async () => { throw fault('EACCES'); };
    else filesystem.open = async (...args) => {
      const handle = await fs.open(...args);
      const write = handle.writeFile.bind(handle);
      const close = handle.close.bind(handle);
      if (stage === 'write') handle.writeFile = async () => { await write('partial bytes'); throw fault('ENOSPC'); };
      if (stage === 'sync') handle.sync = async () => { throw fault('EIO'); };
      if (stage === 'close') {
        let first = true;
        handle.close = async () => { if (first) { first = false; throw fault('EIO'); } await close(); };
      }
      return handle;
    };
    await assert.rejects(writeSvgAtomically(target, next, filesystem), error => {
      assert.equal(error.code, stage);
      assert.ok(!error.message.includes('Synthetic'));
      assert.match(error.message, /Previous output was not replaced/);
      return true;
    });
    assert.equal(await fs.readFile(target, 'utf8'), previous);
    assert.deepEqual(await fs.readdir(directory), ['card.svg']);
  });
}

test('an exclusive-create collision never deletes a temporary file owned by another writer', async t => {
  const directory = await workspace(t);
  const target = join(directory, 'card.svg');
  await fs.writeFile(target, previous);
  let collision;
  await assert.rejects(writeSvgAtomically(target, next, { ...fs, open: async path => {
    collision = path;
    await fs.writeFile(path, 'owned by another writer', { flag: 'wx' });
    throw fault('EEXIST');
  } }), /create a temporary/);
  assert.equal(await fs.readFile(collision, 'utf8'), 'owned by another writer');
  assert.equal(await fs.readFile(target, 'utf8'), previous);
});

test('cleanup failure is reported without hiding the original failure or exposing raw errors', async t => {
  const directory = await workspace(t);
  const target = join(directory, 'card.svg');
  await fs.writeFile(target, previous);
  await assert.rejects(writeSvgAtomically(target, next, {
    ...fs, rename: async () => { throw fault('EPERM'); }, unlink: async () => { throw fault('EACCES'); },
  }), error => {
    assert.equal(error.code, 'replace');
    assert.match(error.message, /cleanup also failed/);
    assert.ok(!error.message.includes('Synthetic'));
    return true;
  });
  assert.equal(await fs.readFile(target, 'utf8'), previous);
  assert.equal((await fs.readdir(directory)).filter(name => name.endsWith('.tmp')).length, 1);
});

test('concurrent writers publish a complete winner and leave no temporary files', async t => {
  const directory = await workspace(t);
  const target = join(directory, 'card.svg');
  await fs.writeFile(target, previous);
  const variants = Array.from({ length: 5 }, (_, i) => `<svg>${String(i).repeat(100_000)}</svg>`);
  const results = await Promise.allSettled(variants.map(svg => writeSvgAtomically(target, svg)));
  assert.ok(results.some(result => result.status === 'fulfilled'));
  // Windows may reject a competing rename while another process holds the destination.
  for (const result of results) if (result.status === 'rejected') assert.ok(['replace', 'inspect'].includes(result.reason.code));
  assert.ok(variants.includes(await fs.readFile(target, 'utf8')));
  assert.deepEqual(await fs.readdir(directory), ['card.svg']);
});

test('destination type is checked again before publication', async t => {
  const directory = await workspace(t);
  const target = join(directory, 'card.svg');
  await fs.writeFile(target, previous);
  let checks = 0;
  await assert.rejects(writeSvgAtomically(target, next, { ...fs, lstat: async path => {
    checks++;
    return checks === 1 ? fs.lstat(path) : { isFile: () => false };
  } }), /regular file/);
  assert.equal(await fs.readFile(target, 'utf8'), previous);
  assert.deepEqual(await fs.readdir(directory), ['card.svg']);
});
