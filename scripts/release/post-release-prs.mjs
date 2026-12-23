#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file Prepare the two pull requests that follow a stable release.
 * @input A published `vX.Y.Z` tag and a checkout of current `main`.
 * @output The merge-back or next-plan changes, staged in the working tree.
 * @position Called by post-release-prs.yml; the release process's step 5.3 and
 *   5.4 (docs/release.md). It writes only the working tree and the index.
 *
 * merge-back: apply the published branch's outputs (`git diff <cut> vX`, minus
 * `.release/`) onto main as one three-way projection, then run the
 * `release-merge-back` validator against the tag.
 * next-plan: move every fixed-group version to the next plan (the patch
 * successor unless `--next` names the minor), repin exact internal
 * dependencies, refresh the lockfile, and rebuild the Pages assets that carry
 * the version.
 */

import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const VERSION_RE = /^\d+\.\d+\.\d+$/;
const PAGES_HEADER =
  '/* Copyright (c) Meta Platforms, Inc. and affiliates. */\n\n';

function run(command, args, {root = ROOT, input} = {}) {
  return execFileSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    input,
    stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'inherit'],
    maxBuffer: 256 * 1024 * 1024,
  });
}

/** The cut SHA the tag's release marker records. */
export function cutShaAtTag(root, tag) {
  const marker = JSON.parse(
    run('git', ['show', `${tag}:.release/active.json`], {root}),
  );
  if (!/^[0-9a-f]{40}$/.test(marker.cutSha ?? ''))
    throw new Error(`${tag} carries no release marker with a cut SHA`);
  return marker.cutSha;
}

/** Stage the published branch's outputs on the current checkout. */
export function projectMergeBack(root, version) {
  const tag = `v${version}`;
  const cut = cutShaAtTag(root, tag);
  const patch = run(
    'git',
    ['diff', '--binary', cut, tag, '--', '.', ':(exclude).release'],
    {root},
  );
  if (patch.trim() === '')
    throw new Error(`${tag} has no outputs to merge back`);
  run('git', ['apply', '-3', '--index'], {root, input: patch});
  return {tag, cut};
}

/** The fixed release group, from `.changeset/config.json`. */
export function fixedGroup(root) {
  const config = JSON.parse(
    fs.readFileSync(path.join(root, '.changeset/config.json'), 'utf8'),
  );
  return new Set((config.fixed ?? []).flat());
}

/** Every workspace package.json path, keyed by package name. */
function workspaceManifests(root) {
  const found = new Map();
  for (const dir of ['packages', 'packages/themes', 'apps', 'internal']) {
    const abs = path.join(root, dir);
    if (!fs.existsSync(abs)) continue;
    for (const entry of fs.readdirSync(abs, {withFileTypes: true})) {
      const file = path.join(abs, entry.name, 'package.json');
      if (!entry.isDirectory() || !fs.existsSync(file)) continue;
      const name = JSON.parse(fs.readFileSync(file, 'utf8')).name;
      if (name) found.set(name, file);
    }
  }
  return found;
}

/**
 * Move every fixed-group package from `released` to `next`. Only the
 * `version` field changes, so the file keeps its formatting.
 * @returns {string[]} the changed package names
 */
export function bumpFixedGroup(root, released, next) {
  if (!VERSION_RE.test(released) || !VERSION_RE.test(next))
    throw new Error(`versions must be X.Y.Z: ${released} -> ${next}`);
  const group = fixedGroup(root);
  const manifests = workspaceManifests(root);
  const changed = [];
  for (const name of [...group].sort()) {
    const file = manifests.get(name);
    if (!file)
      throw new Error(`fixed-group package ${name} is not in the workspace`);
    const text = fs.readFileSync(file, 'utf8');
    const from = `"version": "${released}"`;
    if (!text.includes(from))
      throw new Error(`${name} does not declare ${released}`);
    fs.writeFileSync(file, text.replace(from, `"version": "${next}"`));
    changed.push(name);
  }
  return changed;
}

/** The released version's successor: the patch, or the minor `--next` names. */
export function nextPlan(released, requested = null) {
  const [major, minor, patch] = released.split('.').map(Number);
  const patchNext = `${major}.${minor}.${patch + 1}`;
  const minorNext = `${major}.${minor + 1}.0`;
  if (requested === null || requested === patchNext) return patchNext;
  if (requested === minorNext) return minorNext;
  throw new Error(
    `next plan after ${released} must be ${patchNext} or an owner-named ${minorNext}`,
  );
}

/** Rewrite the Pages assets that embed Core's and Neutral's built CSS. */
export function refreshPagesAssets(root, next) {
  const assets = path.join(root, '.github/pages/assets');
  for (const [out, src] of [
    ['astryx.css', 'packages/core/dist/astryx.css'],
    ['theme.css', 'packages/themes/neutral/dist/theme.css'],
  ]) {
    fs.writeFileSync(
      path.join(assets, out),
      PAGES_HEADER + fs.readFileSync(path.join(root, src), 'utf8'),
    );
  }
  const manifestFile = path.join(assets, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  manifest.sources = {
    '@astryxdesign/core': next,
    '@astryxdesign/theme-neutral': next,
  };
  for (const file of Object.keys(manifest.files)) {
    manifest.files[file].sha256 = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(assets, file)))
      .digest('hex');
  }
  fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
}

function option(args, name) {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? null : args[at + 1];
}

async function main(args) {
  const [command] = args;
  const version = option(args, 'version');
  if (!VERSION_RE.test(version ?? ''))
    throw new Error('--version X.Y.Z (the released version) is required');
  if (command === 'merge-back') {
    const {tag} = projectMergeBack(ROOT, version);
    run('node', [
      'scripts/release/active-release.mjs',
      'validate-merge-back',
      '--release-ref',
      tag,
      '--base',
      'HEAD',
      '--active-branches',
      `release/${tag}`,
    ]);
    console.log(`merge-back of ${tag} staged and validated`);
    return;
  }
  if (command === 'next-plan') {
    const requested = option(args, 'next');
    // The release's own marker and npm decide readiness; the parity check
    // against an old release skips the live npm read.
    const next = args.includes('--skip-publication-check')
      ? nextPlan(version, requested)
      : run('node', [
          'scripts/release/active-release.mjs',
          'next-plan-version',
          '--released-version',
          version,
          '--release-ref',
          `v${version}`,
          ...(requested ? ['--owner-version', requested] : []),
        ]).trim();
    bumpFixedGroup(ROOT, version, next);
    run('node', ['scripts/sync-internal-deps.mjs']);
    run('pnpm', ['install', '--lockfile-only']);
    if (!args.includes('--skip-assets')) {
      for (const pkg of ['build', 'core', 'theme-neutral'])
        run('pnpm', ['-F', `@astryxdesign/${pkg}`, 'build']);
      refreshPagesAssets(ROOT, next);
    }
    run('git', [
      'add',
      '-A',
      '--',
      'packages',
      'apps',
      'internal',
      'pnpm-lock.yaml',
      '.github/pages/assets',
    ]);
    console.log(`next plan ${next} staged`);
    return;
  }
  throw new Error('command must be merge-back or next-plan');
}

if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}
