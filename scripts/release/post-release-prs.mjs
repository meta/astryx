#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file Stage the two pull requests that follow a stable release.
 * @input A published `vX.Y.Z` tag and a checkout of current `main`.
 * @output The merge-back or next-plan change, staged in the index.
 * @position Called by post-release-prs.yml for release steps 5.3 and 5.4
 *   (docs/release.md). It writes only the working tree and the index.
 */

import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {expandWorkspaceDirs} from '../lib/workspace-globs.mjs';
import {nextPlannedVersion} from './active-release.mjs';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

const run = (args, {root = ROOT, input} = {}) =>
  execFileSync(args[0], args.slice(1), {
    cwd: root,
    encoding: 'utf8',
    input,
    stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'inherit'],
    maxBuffer: 256 * 1024 * 1024,
  });

/** Apply the published branch's outputs (`git diff <cut> vX`, minus `.release/`). */
export function projectMergeBack(root, version) {
  const tag = `v${version}`;
  const {cutSha} = JSON.parse(
    run(['git', 'show', `${tag}:.release/active.json`], {root}),
  );
  if (!/^[0-9a-f]{40}$/.test(cutSha ?? ''))
    throw new Error(`${tag} carries no release marker with a cut SHA`);
  const patch = run(
    ['git', 'diff', '--binary', cutSha, tag, '--', '.', ':(exclude).release'],
    {root},
  );
  run(['git', 'apply', '-3', '--index'], {root, input: patch});
}

/** Move the fixed group's `version` fields from `released` to `next`, nothing else. */
export function bumpFixedGroup(root, released, next) {
  const read = file => fs.readFileSync(file, 'utf8');
  const group = new Set(
    JSON.parse(read(path.join(root, '.changeset/config.json'))).fixed.flat(),
  );
  const changed = [];
  for (const dir of expandWorkspaceDirs(root)) {
    const file = path.join(dir, 'package.json');
    const text = fs.existsSync(file) ? read(file) : '{}';
    const {name} = JSON.parse(text);
    if (!group.delete(name)) continue;
    const from = `"version": "${released}"`;
    if (!text.includes(from))
      throw new Error(`${name} does not declare ${released}`);
    fs.writeFileSync(file, text.replace(from, `"version": "${next}"`));
    changed.push(name);
  }
  if (group.size)
    throw new Error(`fixed-group packages not in the workspace: ${[...group]}`);
  return changed.sort();
}

/** Rewrite the Pages assets that embed Core's and Neutral's built CSS. */
export function refreshPagesAssets(root, next) {
  const assets = path.join(root, '.github/pages/assets');
  const header = '/* Copyright (c) Meta Platforms, Inc. and affiliates. */\n\n';
  for (const [out, src] of [
    ['astryx.css', 'packages/core/dist/astryx.css'],
    ['theme.css', 'packages/themes/neutral/dist/theme.css'],
  ])
    fs.writeFileSync(
      path.join(assets, out),
      header + fs.readFileSync(path.join(root, src), 'utf8'),
    );
  const file = path.join(assets, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  manifest.sources = {
    '@astryxdesign/core': next,
    '@astryxdesign/theme-neutral': next,
  };
  for (const name of Object.keys(manifest.files))
    manifest.files[name].sha256 = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(assets, name)))
      .digest('hex');
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

function main(argv) {
  const {positionals, values} = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      version: {type: 'string'},
      next: {type: 'string'},
      'skip-publication-check': {type: 'boolean'},
    },
  });
  const [command] = positionals;
  const {version} = values;
  if (!/^\d+\.\d+\.\d+$/.test(version ?? ''))
    throw new Error('--version X.Y.Z is required');
  const tag = `v${version}`;
  if (command === 'merge-back') {
    projectMergeBack(ROOT, version);
    const validate = [
      'validate-merge-back',
      '--release-ref',
      tag,
      '--base',
      'HEAD',
    ];
    run([
      'node',
      'scripts/release/active-release.mjs',
      ...validate,
      '--active-branches',
      `release/${tag}`,
    ]);
  } else if (command === 'next-plan') {
    // The release's marker and npm decide readiness; a parity run against an
    // old release skips the live npm read.
    const next = values['skip-publication-check']
      ? nextPlannedVersion(version, values.next ?? null)
      : run([
          'node',
          'scripts/release/active-release.mjs',
          'next-plan-version',
          '--released-version',
          version,
          '--release-ref',
          tag,
          ...(values.next ? ['--owner-version', values.next] : []),
        ]).trim();
    if (!next)
      throw new Error(`no next plan after ${version} for ${values.next}`);
    bumpFixedGroup(ROOT, version, next);
    run(['node', 'scripts/sync-internal-deps.mjs']);
    run(['pnpm', 'install', '--lockfile-only']);
    for (const pkg of ['build', 'core', 'theme-neutral'])
      run(['pnpm', '-F', `@astryxdesign/${pkg}`, 'build']);
    refreshPagesAssets(ROOT, next);
    run([
      'git',
      'add',
      '-A',
      '--',
      'packages',
      'apps',
      'internal',
      'pnpm-lock.yaml',
      '.github/pages/assets',
    ]);
  } else {
    throw new Error('command must be merge-back or next-plan');
  }
}

if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
