// Copyright (c) Meta Platforms, Inc. and affiliates.

// Guarded deletes for the repository's Node scripts. A script deletes or empties a folder only when the folder is empty
// or carries the marker file the script wrote into it when it created it. The convention is the platform CLI's own
// (`preview bundle --out`, packages/react-native/platform/cli/verbs/preview.js): a dot-file named `.astryx-<tool>` in
// the folder, written first, holding one "written by" line. packages/react-native/scripts/owned-dir.sh is the same guard for shell
// scripts; packages/react-native/scripts/owned-dir.test.mjs tests both and every script route that uses them.
//
// Refused (a RefusedDelete naming the path and the reason) with nothing removed: an empty path, a relative path, a path
// holding a control character, a symbolic link (whatever it points at, marked or not), something that is not a folder,
// the filesystem root, the home folder, the working directory or a folder holding either, and a non-empty folder
// without the marker.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export class RefusedDelete extends Error {
  constructor(dir, reason, why) {
    super(`refused to delete or empty ${JSON.stringify(String(dir))}: ${why}; nothing was removed`);
    this.name = 'RefusedDelete';
    this.dir = dir;
    this.reason = reason;
  }
}

function checkMarker(marker) {
  if (typeof marker !== 'string' || !/^\.astryx-[A-Za-z0-9._-]+$/.test(marker)) throw new Error(`owned-dir: the marker name ${JSON.stringify(marker)} is not .astryx-<tool>`);
}

function real(dir) {
  try {
    return fs.realpathSync(dir);
  } catch {
    return null;
  }
}

/** `held` is `dir` or below it (separator-safe: `/a/b` never holds `/a/bc`). */
function holds(dir, held) {
  const prefix = dir.endsWith(path.sep) ? dir : dir + path.sep;
  return held === dir || held.startsWith(prefix);
}

/**
 * Whether `dir` may be deleted or emptied by the owner of `marker`: returns 'absent', 'empty' or 'marked', or throws a
 * RefusedDelete. `home` and `cwd` default to the process's.
 */
export function ownedCheck(dir, marker, {home = os.homedir(), cwd = process.cwd()} = {}) {
  checkMarker(marker);
  if (typeof dir !== 'string' || dir === '') throw new RefusedDelete(dir, 'empty', 'the path is empty');
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(dir)) throw new RefusedDelete(dir, 'garbage', 'the path holds a control character');
  if (!path.isAbsolute(dir)) throw new RefusedDelete(dir, 'relative', 'not an absolute path');
  let stat;
  try {
    stat = fs.lstatSync(dir);
  } catch (error) {
    if (error.code === 'ENOENT') return 'absent';
    throw new RefusedDelete(dir, 'unreadable', `it cannot be read (${error.code})`);
  }
  if (stat.isSymbolicLink()) throw new RefusedDelete(dir, 'symlink', 'it is a symbolic link (never followed, marked or not)');
  if (!stat.isDirectory()) throw new RefusedDelete(dir, 'not-folder', 'not a folder');
  const resolved = real(dir);
  if (resolved === null) throw new RefusedDelete(dir, 'unreadable', 'the folder cannot be resolved');
  if (path.parse(resolved).root === resolved) throw new RefusedDelete(dir, 'root', 'it is the filesystem root');
  for (const held of [home, cwd]) {
    const heldReal = held ? real(held) : null;
    if (heldReal && holds(resolved, heldReal)) throw new RefusedDelete(dir, 'home', `it ${heldReal === resolved ? 'is' : 'holds'} the home folder or the working directory (${heldReal})`);
  }
  const entries = fs.readdirSync(resolved);
  if (entries.length === 0) return 'empty';
  if (entries.includes(marker)) {
    const markerStat = fs.lstatSync(path.join(resolved, marker));
    if (markerStat.isFile()) return 'marked';
  }
  throw new RefusedDelete(dir, 'foreign', `it is not empty and carries no ${marker} marker (this script did not create it)`);
}

/** Removes `dir` when ownedCheck passes (absent: nothing to do; returns whether something was removed). */
export function ownedRemove(dir, marker, {rm = fs.rmSync, ...where} = {}) {
  if (ownedCheck(dir, marker, where) === 'absent') return false;
  rm(dir, {recursive: true, force: true});
  return true;
}

/** Writes the marker into `dir` (which must exist): "written by <writer>". */
export function writeMarker(dir, marker, writer) {
  checkMarker(marker);
  fs.writeFileSync(path.join(dir, marker), `written by ${writer}; only a folder carrying this file (or an empty one) is ever deleted or emptied by it\n`);
}

/** Creates `dir` (when ownedCheck passes) and writes the marker into it. */
export function ownedMkdir(dir, marker, writer, where = {}) {
  ownedCheck(dir, marker, where);
  fs.mkdirSync(dir, {recursive: true});
  if (!fs.existsSync(path.join(dir, marker))) writeMarker(dir, marker, writer);
  return dir;
}

/** A new temporary folder (fs.mkdtempSync under `os.tmpdir()`) with the marker written into it first. */
export function ownedMkdtemp(prefix, marker, writer) {
  checkMarker(marker);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  writeMarker(dir, marker, writer);
  return dir;
}
