// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The executable bits of a packed package
 *   (scripts/npm/packed-executables.mjs) and the publish step's pack
 *   (packWithExecutables in scripts/npm/publish-package.mjs).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

import {describe, expect, it} from 'vitest';

import {
  executableProblems,
  packageExecutables,
  tarballModes,
  withExecutableBits,
} from './packed-executables.mjs';
import {packWithExecutables} from './publish-package.mjs';

/** A gzipped ustar archive of `files` ({name, mode, data}) under package/. */
function tarball(files) {
  const blocks = [];
  for (const {name, mode, data} of files) {
    const body = Buffer.from(data);
    const header = Buffer.alloc(512);
    header.write(`package/${name}`, 0, 100, 'latin1');
    header.write(`${mode.toString(8).padStart(7, '0')}\0`, 100, 8, 'latin1');
    header.write('0000000\0', 108, 8, 'latin1');
    header.write('0000000\0', 116, 8, 'latin1');
    header.write(
      `${body.length.toString(8).padStart(11, '0')}\0`,
      124,
      12,
      'latin1',
    );
    header.write('00000000000\0', 136, 12, 'latin1');
    header.write('0', 156, 1, 'latin1');
    header.write('ustar\0', 257, 6, 'latin1');
    header.write('00', 263, 2, 'latin1');
    header.fill(0x20, 148, 156);
    let sum = 0;
    for (const byte of header) sum += byte;
    header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'latin1');
    blocks.push(header, body, Buffer.alloc((512 - (body.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return zlib.gzipSync(Buffer.concat(blocks));
}

/** Whether every header checksum of a gzipped tar is valid. */
function checksumsValid(tgz) {
  const tar = zlib.gunzipSync(tgz);
  for (let at = 0; at + 512 <= tar.length;) {
    const header = Buffer.from(tar.subarray(at, at + 512));
    if (header.every(byte => byte === 0)) return true;
    const recorded = parseInt(header.toString('latin1', 148, 154), 8);
    header.fill(0x20, 148, 156);
    let sum = 0;
    for (const byte of header) sum += byte;
    if (sum !== recorded) return false;
    const size = parseInt(header.toString('latin1', 124, 135), 8);
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return true;
}

const MANIFEST = {
  name: '@astryxdesign/fixture',
  version: '1.0.0',
  astryx: {executables: ['bin/cli.js', 'scripts/run.sh']},
};

// As `pnpm pack` writes it: only the bin target is executable.
const PACKED = tarball([
  {name: 'package.json', mode: 0o644, data: '{}'},
  {name: 'bin/cli.js', mode: 0o755, data: '#!/usr/bin/env node\n'},
  {name: 'scripts/run.sh', mode: 0o644, data: '#!/bin/bash\necho run\n'},
  {name: 'lib/index.js', mode: 0o644, data: 'export {};\n'},
]);

describe('packageExecutables', () => {
  it('reads astryx.executables, [] when absent', () => {
    expect(packageExecutables(MANIFEST)).toEqual([
      'bin/cli.js',
      'scripts/run.sh',
    ]);
    expect(packageExecutables({name: 'x'})).toEqual([]);
  });

  it('refuses entries that are not package-relative paths', () => {
    for (const bad of [['/abs'], ['../up'], ['a/../b'], [''], [1], 'x']) {
      expect(() =>
        packageExecutables({name: 'x', astryx: {executables: bad}}),
      ).toThrow(/astryx\.executables must be a list/);
    }
  });
});

describe('executableProblems', () => {
  it('names a listed file packed without its bit, and one not packed', () => {
    expect(executableProblems(MANIFEST, PACKED)).toEqual([
      'scripts/run.sh: packed without its executable bit (mode 0644)',
    ]);
    expect(
      executableProblems(
        {...MANIFEST, astryx: {executables: ['bin/cli.js', 'gone.sh']}},
        PACKED,
      ),
    ).toEqual(['gone.sh: listed in astryx.executables but not in the tarball']);
  });
});

describe('withExecutableBits', () => {
  it('sets the bit on the listed files only, with valid headers and the same contents', () => {
    const fixed = withExecutableBits(PACKED, packageExecutables(MANIFEST));
    const modes = tarballModes(fixed);
    expect(modes.get('scripts/run.sh')).toBe(0o755);
    expect(modes.get('bin/cli.js')).toBe(0o755);
    expect(modes.get('lib/index.js')).toBe(0o644);
    expect(modes.get('package.json')).toBe(0o644);
    expect(executableProblems(MANIFEST, fixed)).toEqual([]);
    expect(checksumsValid(fixed)).toBe(true);
    const unpack = tgz => {
      const tar = Buffer.from(zlib.gunzipSync(tgz));
      // Mode and checksum fields aside, every byte is the same.
      for (let at = 0; at < tar.length; at += 512) {
        if (
          tar.subarray(at, at + 512).toString('latin1', 257, 262) === 'ustar'
        ) {
          tar.fill(0, at + 100, at + 108);
          tar.fill(0, at + 148, at + 156);
        }
      }
      return tar;
    };
    expect(unpack(fixed).equals(unpack(PACKED))).toBe(true);
  });
});

describe('packWithExecutables', () => {
  it('packs, sets the listed bits and returns the checked tarball', () => {
    const outDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'packed-executables-'),
    );
    try {
      const file = packWithExecutables({
        dir: '/pkg',
        outDir,
        manifest: MANIFEST,
        pack: (dir, out) => {
          expect(dir).toBe('/pkg');
          fs.writeFileSync(path.join(out, 'fixture-1.0.0.tgz'), PACKED);
        },
      });
      expect(file).toBe(path.join(outDir, 'fixture-1.0.0.tgz'));
      expect(executableProblems(MANIFEST, fs.readFileSync(file))).toEqual([]);
    } finally {
      fs.rmSync(outDir, {recursive: true, force: true});
    }
  });

  it('refuses a tarball that does not carry a listed file', () => {
    const outDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'packed-executables-'),
    );
    try {
      expect(() =>
        packWithExecutables({
          dir: '/pkg',
          outDir,
          manifest: {...MANIFEST, astryx: {executables: ['gone.sh']}},
          pack: (dir, out) =>
            fs.writeFileSync(path.join(out, 'fixture-1.0.0.tgz'), PACKED),
        }),
      ).toThrow(
        /is not published: gone\.sh: listed in astryx\.executables but not in the tarball/,
      );
    } finally {
      fs.rmSync(outDir, {recursive: true, force: true});
    }
  });
});
