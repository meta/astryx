// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The executable bits of a packed package: its tarball must carry each
 *   file the package lists as executable with the bit set.
 * @input A package's package.json (`astryx.executables`: package-relative
 *   paths) and its gzipped npm tarball.
 * @output `executableProblems` names each listed file the tarball lacks or
 *   carries without an executable bit; `withExecutableBits` returns the
 *   tarball with those bits set (nothing else changes). As a command,
 *   `node scripts/npm/packed-executables.mjs --dir <package dir> --tarball
 *   <file>` exits 1 naming each problem.
 * @position publish-package.mjs packs a package that lists executables with
 *   `pnpm pack`, which marks only `bin` targets executable, sets the listed
 *   bits here, checks the result and publishes that tarball. A package that
 *   lists none publishes as before.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';

const BLOCK = 512;

/** The package-relative paths `astryx.executables` lists ([] when none). */
export function packageExecutables(manifest) {
  const list = manifest?.astryx?.executables ?? [];
  const valid =
    Array.isArray(list) &&
    list.every(
      entry =>
        typeof entry === 'string' &&
        entry !== '' &&
        !entry.startsWith('/') &&
        !entry.split('/').includes('..'),
    );
  if (!valid) {
    throw new Error(
      `${manifest?.name ?? 'package.json'}: astryx.executables must be a list of package-relative file paths`,
    );
  }
  return list;
}

function field(header, start, length) {
  return header
    .subarray(start, start + length)
    .toString('latin1')
    .replace(/\0.*$/s, '');
}

/**
 * Each regular file entry of an uncompressed tar: its path without npm's
 * `package/` prefix, its header offset and its permission bits.
 */
function entries(tar) {
  const out = [];
  for (let at = 0; at + BLOCK <= tar.length;) {
    const header = tar.subarray(at, at + BLOCK);
    if (header.every(byte => byte === 0)) break;
    const size = parseInt(field(header, 124, 12).trim() || '0', 8);
    const prefix = field(header, 345, 155);
    const name = prefix
      ? `${prefix}/${field(header, 0, 100)}`
      : field(header, 0, 100);
    const type = field(header, 156, 1);
    if (type === '0' || type === '') {
      out.push({
        path: name.replace(/^package\//, ''),
        offset: at,
        mode: parseInt(field(header, 100, 8).trim() || '0', 8) & 0o7777,
      });
    }
    at += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
  }
  return out;
}

/** Each regular file's permission bits in a gzipped tarball, by path. */
export function tarballModes(tgz) {
  return new Map(
    entries(zlib.gunzipSync(tgz)).map(entry => [entry.path, entry.mode]),
  );
}

/** The listed executables a tarball lacks or carries without the bit. */
export function executableProblems(manifest, tgz) {
  const modes = tarballModes(tgz);
  return packageExecutables(manifest).flatMap(rel => {
    if (!modes.has(rel)) {
      return [`${rel}: listed in astryx.executables but not in the tarball`];
    }
    const mode = modes.get(rel);
    return mode & 0o111
      ? []
      : [
          `${rel}: packed without its executable bit (mode ${mode.toString(8).padStart(4, '0')})`,
        ];
  });
}

/**
 * The gzipped tarball with the executable bits (0755) set on each listed
 * file it carries; every other byte of the archive is kept.
 */
export function withExecutableBits(tgz, list) {
  const tar = Buffer.from(zlib.gunzipSync(tgz));
  const wanted = new Set(list);
  for (const entry of entries(tar)) {
    if (!wanted.has(entry.path) || entry.mode & 0o111) continue;
    const header = tar.subarray(entry.offset, entry.offset + BLOCK);
    header.write(
      `${(entry.mode | 0o755).toString(8).padStart(7, '0')}\0`,
      100,
      8,
      'latin1',
    );
    // The checksum: the header's bytes summed with its own field as spaces.
    header.fill(0x20, 148, 156);
    let sum = 0;
    for (const byte of header) sum += byte;
    header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'latin1');
  }
  return zlib.gzipSync(tar, {level: 9});
}

function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i]?.startsWith('--') || argv[i + 1] == null) {
      throw new Error(
        'usage: packed-executables.mjs --dir <package dir> --tarball <file>',
      );
    }
    args[argv[i].slice(2)] = argv[i + 1];
  }
  if (!args.dir || !args.tarball) {
    throw new Error(
      'usage: packed-executables.mjs --dir <package dir> --tarball <file>',
    );
  }
  const manifest = JSON.parse(
    fs.readFileSync(path.join(args.dir, 'package.json'), 'utf8'),
  );
  const problems = executableProblems(manifest, fs.readFileSync(args.tarball));
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log(
    `${manifest.name}: ${packageExecutables(manifest).length} executables keep their bit`,
  );
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
