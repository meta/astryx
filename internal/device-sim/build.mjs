#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Builds the device simulator into internal/device-sim/__generated__/.
//
// Node alone: extracts every contract block (readBlocks) and the theme's
// token defaults, and writes a page that shows the blocks. With cargo on the
// PATH: also runs the Rust generator, which writes the generated components,
// pairing traces and coverage into the page, and builds the wasm module the
// page uses to invent devices. Nothing in __generated__/ is committed.
//
//   node internal/device-sim/build.mjs [--no-rust]

import {execFileSync, spawnSync} from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = join(here, '__generated__');
// The components the page shows live. Coverage covers every block.
const DEMO = ['Button', 'RadioList', 'Dialog'];

mkdirSync(out, {recursive: true});

// 1. Blocks, with each module's owner-record row ids (coverage counts how
//    many a behavior has a test for).
const {readBlocks} = await import(join(root, 'scripts/check-contracts.mjs'));
const blocks = await readBlocks(root);
const ROW = /^\|\s*((?:FR|INV|AR|ORD|PR|AV)\d+[a-z]?)\s*\|/gm;
const BULLET = /^\s*-\s+\*\*((?:FR|INV|AR|ORD|PR|AV)\d+[a-z]?)\b/gm;
for (const b of blocks) {
  if (b.kind !== 'module' || !b.file) continue;
  const path = join(root, b.file);
  if (!existsSync(path)) continue;
  const text = readFileSync(path, 'utf8');
  const rows = new Set(
    [...text.matchAll(ROW), ...text.matchAll(BULLET)].map(m => m[1]),
  );
  b.value = {...b.value, _rows: [...rows]};
}
writeFileSync(join(out, 'blocks.json'), JSON.stringify({blocks}));

// 2. The theme's token defaults (`'--name': 'value'` in the *Defaults maps).
const tokenSrc = readFileSync(
  join(root, 'packages/core/src/theme/tokens.stylex.ts'),
  'utf8',
);
const tokens = Object.fromEntries(
  [...tokenSrc.matchAll(/'(--[a-z0-9-]+)':\s*'([^']*)'/g)].map(m => [
    m[1],
    m[2],
  ]),
);
writeFileSync(join(out, 'tokens.json'), JSON.stringify(tokens));

// 3. The generator, when Rust is installed.
const hasCargo =
  !process.argv.includes('--no-rust') &&
  spawnSync('cargo', ['--version'], {stdio: 'ignore'}).status === 0;
const manifest = join(here, 'generator/Cargo.toml');
if (hasCargo) {
  execFileSync(
    'cargo',
    [
      'run',
      '--quiet',
      '--release',
      '--manifest-path',
      manifest,
      '--',
      '--blocks',
      join(out, 'blocks.json'),
      '--out',
      out,
      '--page',
      join(here, 'page'),
      '--demo',
      DEMO.join(','),
      '--inline-blocks',
    ],
    {stdio: 'inherit'},
  );
  const wasm = spawnSync(
    'cargo',
    [
      'build',
      '--quiet',
      '--release',
      '--lib',
      '--target',
      'wasm32-unknown-unknown',
      '--manifest-path',
      manifest,
    ],
    {stdio: 'inherit'},
  );
  const built = join(
    here,
    'generator/target/wasm32-unknown-unknown/release/device_sim.wasm',
  );
  if (wasm.status === 0 && existsSync(built))
    copyFileSync(built, join(out, 'device_sim.wasm'));
  else
    console.log(
      'device-sim: no wasm32 target; the page works, but cannot invent devices (rustup target add wasm32-unknown-unknown).',
    );
} else {
  // The page without generated output: the blocks, and a note where the
  // components would be.
  const html = readFileSync(join(here, 'page/index.html'), 'utf8')
    .replace('/*SIM_CSS*/', readFileSync(join(here, 'page/sim.css'), 'utf8'))
    .replace('/*SIM_JS*/', readFileSync(join(here, 'page/sim.js'), 'utf8'))
    .replace(
      '/*SIM_TOKENS*/null',
      JSON.stringify(tokens).replace(/</g, '\\u003c'),
    )
    .replace(
      '/*SIM_BLOCKS*/null',
      JSON.stringify({blocks}).replace(/</g, '\\u003c'),
    );
  writeFileSync(join(out, 'index.html'), html);
  console.log(
    `device-sim: ${blocks.length} blocks extracted; components need the Rust generator (cargo not found).`,
  );
}
