#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Copies third-party browser assets into public/ so the playground can run
 * fully self-hosted (corpnet blocks external CDNs like jsdelivr / unpkg):
 *
 *   - monaco-editor/min/vs        -> public/monaco/vs   (Monaco AMD loader + workers)
 *   - typescript/lib/typescript.js -> public/vendor/typescript.js (in-browser TSX transpile + AST)
 *
 * Idempotent: skips a copy that is already current. Run as part of `generate`.
 */

import {createRequire} from 'node:module';
import {
  cpSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, '..', 'public');

/**
 * Resolve a vendored dependency, returning null (with a warning) instead of
 * throwing when it isn't installed. A partial/offline install shouldn't abort
 * the whole `generate` chain — data generation already ran; only the
 * playground editor/preview degrade until a full install provides these.
 */
function tryResolve(spec) {
  try {
    return require.resolve(spec);
  } catch {
    console.warn(
      `vendor: '${spec}' not installed — skipping (run a full install to enable it)`,
    );
    return null;
  }
}

/**
 * A package's folder, found on the node_modules search path rather than through
 * its exports map: monaco-editor 0.56 and later export neither `package.json`
 * nor `min/`, so `require.resolve` cannot reach them. Returns null, with a
 * warning, when the package isn't installed.
 */
function packageDir(name) {
  for (const base of require.resolve.paths(name) ?? []) {
    const dir = join(base, name);
    if (existsSync(join(dir, 'package.json'))) return dir;
  }
  console.warn(
    `vendor: '${name}' not installed — skipping (run a full install to enable it)`,
  );
  return null;
}

// --- Monaco editor (min/vs) ---
// The copy records the installed version, so an upgrade replaces an older copy
// (and the DOMPurify it bundles) instead of keeping it.
const monacoDir = packageDir('monaco-editor');
const monacoDest = join(publicDir, 'monaco', 'vs');
const monacoStamp = join(publicDir, 'monaco', 'VERSION');
if (!monacoDir) {
  // skipped — warned above
} else {
  const version = JSON.parse(
    readFileSync(join(monacoDir, 'package.json'), 'utf8'),
  ).version;
  const copied = existsSync(monacoStamp)
    ? readFileSync(monacoStamp, 'utf8').trim()
    : null;
  if (copied === version && existsSync(join(monacoDest, 'loader.js'))) {
    console.log(
      `monaco: ${version} already present at public/monaco/vs — skipping`,
    );
  } else {
    rmSync(monacoDest, {recursive: true, force: true});
    mkdirSync(dirname(monacoDest), {recursive: true});
    cpSync(join(monacoDir, 'min', 'vs'), monacoDest, {recursive: true});
    writeFileSync(monacoStamp, `${version}\n`);
    console.log(`monaco: copied ${version} min/vs -> public/monaco/vs`);
  }
}

// --- TypeScript (browser UMD) ---
const tsLib = tryResolve('typescript/lib/typescript.js');
const tsDest = join(publicDir, 'vendor', 'typescript.js');
if (!tsLib) {
  // skipped — warned above
} else if (
  existsSync(tsDest) &&
  statSync(tsDest).size === statSync(tsLib).size
) {
  console.log(
    'typescript: already present at public/vendor/typescript.js — skipping',
  );
} else {
  mkdirSync(dirname(tsDest), {recursive: true});
  copyFileSync(tsLib, tsDest);
  console.log('typescript: copied -> public/vendor/typescript.js');
}
