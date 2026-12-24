// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Writes the device explorer's pairing table.
 * @input The contract blocks (internal/device-sim/__generated__/blocks.json,
 *   written by internal/device-sim/build.mjs) and the resolver in
 *   internal/device-sim/generator/ (Rust).
 * @output src/app/(sandbox)/pages/device-explorer/__generated__/device-explorer.json
 * @position Sandbox generate step. Without cargo it prints one line and
 *   exits 0, and the page shows how to generate its data.
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const APP = path.resolve(
  path.dirname(url.fileURLToPath(import.meta.url)),
  '..',
);
const REPO = path.resolve(APP, '../..');
const SIM = path.join(REPO, 'internal/device-sim');
const MANIFEST = path.join(SIM, 'generator/Cargo.toml');
const BLOCKS = path.join(SIM, '__generated__/blocks.json');
const OUT = path.join(
  APP,
  'src/app/(sandbox)/pages/device-explorer/__generated__/device-explorer.json',
);

const cargo = spawnSync('cargo', ['--version'], {stdio: 'ignore'});
if (cargo.error || cargo.status !== 0 || !fs.existsSync(MANIFEST)) {
  console.log(
    'device explorer: skipped (needs cargo and internal/device-sim/generator); the page shows how to generate its data',
  );
  process.exit(0);
}
if (!fs.existsSync(BLOCKS)) {
  const blocks = spawnSync(
    process.execPath,
    [path.join(SIM, 'build.mjs'), '--no-rust'],
    {cwd: REPO, stdio: 'inherit'},
  );
  if (blocks.status !== 0) {
    process.exit(blocks.status ?? 1);
  }
}
fs.mkdirSync(path.dirname(OUT), {recursive: true});
const run = spawnSync(
  'cargo',
  [
    'run',
    '--quiet',
    '--release',
    '--manifest-path',
    MANIFEST,
    '--example',
    'device_explorer',
    '--',
    OUT,
    BLOCKS,
  ],
  {stdio: 'inherit'},
);
process.exit(run.status ?? 1);
