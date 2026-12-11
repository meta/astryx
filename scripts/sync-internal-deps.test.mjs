// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The declared-version pin sync (scripts/sync-internal-deps.mjs) moves
 * every exact internal pin, the CLI's optional Core peer included, to the
 * declared version, and leaves `*` and `workspace:` specs alone.
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';

const SCRIPT = path.join(import.meta.dirname, 'sync-internal-deps.mjs');
const roots = [];
afterEach(() => {
  for (const root of roots.splice(0))
    fs.rmSync(root, {recursive: true, force: true});
});

function write(root, dir, manifest) {
  fs.mkdirSync(path.join(root, dir), {recursive: true});
  fs.writeFileSync(
    path.join(root, dir, 'package.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
}

const read = (root, dir) =>
  JSON.parse(fs.readFileSync(path.join(root, dir, 'package.json'), 'utf8'));

/** A workspace that declares 0.8.0 while its pins still name 0.7.23. */
function workspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-pin-sync-'));
  roots.push(root);
  // The script syncs the workspace one folder above its own.
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.copyFileSync(SCRIPT, path.join(root, 'scripts', 'sync-internal-deps.mjs'));
  write(root, 'packages/core', {
    name: '@astryxdesign/core',
    version: '0.8.0',
    devDependencies: {'@astryxdesign/cli': 'workspace:*'},
  });
  write(root, 'packages/cli', {
    name: '@astryxdesign/cli',
    version: '0.8.0',
    peerDependencies: {'@astryxdesign/core': '0.7.23'},
    peerDependenciesMeta: {'@astryxdesign/core': {optional: true}},
    devDependencies: {'@astryxdesign/core': '*'},
  });
  write(root, 'packages/themes/neutral', {
    name: '@astryxdesign/theme-neutral',
    version: '0.8.0',
    peerDependencies: {'@astryxdesign/core': '0.7.23'},
    devDependencies: {'@astryxdesign/cli': '0.7.23'},
  });
  return root;
}

const sync = root =>
  spawnSync(
    process.execPath,
    [path.join(root, 'scripts/sync-internal-deps.mjs')],
    {
      cwd: root,
      encoding: 'utf8',
    },
  );

describe('sync-internal-deps', () => {
  it("moves the CLI's optional Core peer to the declared version, as it moves a theme's", () => {
    const root = workspace();

    const result = sync(root);

    expect(result.status).toBe(0);
    const cli = read(root, 'packages/cli');
    expect(cli.peerDependencies).toEqual({'@astryxdesign/core': '0.8.0'});
    expect(cli.peerDependenciesMeta).toEqual({
      '@astryxdesign/core': {optional: true},
    });
    expect(cli.devDependencies).toEqual({'@astryxdesign/core': '*'});
    const theme = read(root, 'packages/themes/neutral');
    expect(theme.peerDependencies).toEqual({'@astryxdesign/core': '0.8.0'});
    expect(theme.devDependencies).toEqual({'@astryxdesign/cli': '0.8.0'});
    expect(read(root, 'packages/core').devDependencies).toEqual({
      '@astryxdesign/cli': 'workspace:*',
    });
    expect(result.stdout).toContain(
      '@astryxdesign/cli: peerDependencies @astryxdesign/core 0.7.23 -> 0.8.0',
    );
  });

  it('changes nothing on a second run', () => {
    const root = workspace();
    sync(root);
    const before = read(root, 'packages/cli');

    const result = sync(root);

    expect(result.status).toBe(0);
    expect(read(root, 'packages/cli')).toEqual(before);
    expect(result.stdout).toContain('already in sync');
  });
});
