// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Writes the device explorer's pairing table.
 * @input The contract blocks in docs (readBlocks) and the Node resolver in
 *   internal/device-sim/explorer.mjs.
 * @output src/app/(sandbox)/pages/device-explorer/__generated__/device-explorer.json
 * @position Sandbox generate step, Node only. It fails rather than leave the
 *   page without data, so a build never ships the page's empty state.
 */

import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const APP = path.resolve(
  path.dirname(url.fileURLToPath(import.meta.url)),
  '..',
);
const REPO = path.resolve(APP, '../..');
const OUT = path.join(
  APP,
  'src/app/(sandbox)/pages/device-explorer/__generated__/device-explorer.json',
);

const {readBlocks} = await import(
  url.pathToFileURL(path.join(REPO, 'scripts/check-contracts.mjs')).href
);
const {explorerTable} = await import(
  url.pathToFileURL(path.join(REPO, 'internal/device-sim/explorer.mjs')).href
);

const table = explorerTable(readBlocks(REPO));
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, table);
console.log(
  `device explorer: ${Object.keys(JSON.parse(table).devices).length} devices -> ${path.relative(REPO, OUT)}`,
);
