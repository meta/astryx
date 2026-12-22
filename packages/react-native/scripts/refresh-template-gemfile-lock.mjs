#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Re-resolves the create template's Gemfile.lock (platform/shell/templates/create/common/) after a CocoaPods or gem
// bump in its Gemfile: copies the Gemfile and .bundle/config to a scratch folder, runs `bundle lock` there (resolution
// only — no gem is installed, nothing global is touched), and writes the lock back beside the Gemfile. Every `create`d
// app then installs these pinned gems; the Ruby floor is the Gemfile's `ruby '>= 3.1.0'` (no .ruby-version: rbenv and
// asdf refuse a Ruby that is not installed).
//
// Usage: node scripts/refresh-template-gemfile-lock.mjs [--check]
//   --check   exit 1 when the committed lock no longer matches the Gemfile (a bumped pin without a refresh)
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const TEMPLATE_COMMON = path.resolve(here, '../platform/shell/templates/create/common');

/** Runs Bundler in a scratch copy of the template's Gemfile (+ .bundle/config, + the lock when `withLock`). */
function scratch(withLock) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'template-gems-'));
  fs.copyFileSync(path.join(TEMPLATE_COMMON, 'Gemfile'), path.join(dir, 'Gemfile'));
  fs.mkdirSync(path.join(dir, '.bundle'));
  fs.copyFileSync(path.join(TEMPLATE_COMMON, '_bundle', 'config'), path.join(dir, '.bundle', 'config'));
  if (withLock && fs.existsSync(path.join(TEMPLATE_COMMON, 'Gemfile.lock'))) fs.copyFileSync(path.join(TEMPLATE_COMMON, 'Gemfile.lock'), path.join(dir, 'Gemfile.lock'));
  return dir;
}

/** `bundle check` with the lock frozen: null when the committed lock matches the Gemfile, else Bundler's message. */
export function lockMismatch() {
  const dir = scratch(true);
  try {
    const run = spawnSync('bundle', ['check'], {cwd: dir, encoding: 'utf8', env: {...process.env, BUNDLE_FROZEN: 'true'}});
    if (run.error) throw new Error(`bundle could not run (${run.error.message}): install Ruby with Bundler`);
    const out = `${run.stdout}${run.stderr}`;
    // Gems not installed in the scratch folder is expected; a lock that no longer matches the Gemfile is the finding.
    return /updated Gemfile\.lock|frozen mode|not been updated|could not be found/i.test(out) ? out.trim() : null;
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

/** Resolves a fresh lock and writes Gemfile.lock into the template; returns the lock text. */
export function refreshLock() {
  const dir = scratch(false);
  try {
    const run = spawnSync('bundle', ['lock', '--add-platform', 'ruby'], {cwd: dir, encoding: 'utf8'});
    if (run.error) throw new Error(`bundle could not run (${run.error.message}): install Ruby with Bundler`);
    if (run.status !== 0) throw new Error(`bundle lock failed:\n${run.stdout}${run.stderr}`);
    const lock = fs.readFileSync(path.join(dir, 'Gemfile.lock'), 'utf8');
    fs.writeFileSync(path.join(TEMPLATE_COMMON, 'Gemfile.lock'), lock);
    return lock;
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const argv = process.argv.slice(2);
  if (argv.some(arg => arg !== '--check')) {
    console.error('Usage: node scripts/refresh-template-gemfile-lock.mjs [--check]');
    process.exit(2);
  }
  if (argv.includes('--check')) {
    const mismatch = lockMismatch();
    if (mismatch) {
      console.error(`template Gemfile.lock no longer matches the Gemfile — run node scripts/refresh-template-gemfile-lock.mjs:\n${mismatch}`);
      process.exit(1);
    }
    console.log('template Gemfile.lock matches the Gemfile');
  } else {
    const lock = refreshLock();
    const pins = [...lock.matchAll(/^    (cocoapods|xcodeproj) \(([^)]+)\)$/gm)].map(m => `${m[1]} ${m[2]}`).join(', ');
    console.log(`template Gemfile.lock refreshed (${pins})`);
  }
}
