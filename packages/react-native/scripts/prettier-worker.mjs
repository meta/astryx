// Copyright (c) Meta Platforms, Inc. and affiliates.

// The child process of scripts/prettier.mjs: `prettier-worker.mjs <in.json> <out.json>` reads [{file, text}] and writes
// each text, formatted by the package's Prettier with the settings Prettier finds for its file, as a JSON array.

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const prettierEntry = createRequire(path.join(PACKAGE_ROOT, 'package.json')).resolve('prettier');
const loaded = await import(pathToFileURL(prettierEntry).href);
const prettier = typeof loaded.format === 'function' ? loaded : loaded.default;

const [input, output] = process.argv.slice(2);
const entries = JSON.parse(fs.readFileSync(input, 'utf8'));
const out = [];
// A file outside any folder with Prettier settings (a test's scratch folder) is formatted with the package's own, so a
// generator writes the same text wherever it writes.
const packageOptions = (await prettier.resolveConfig(path.join(PACKAGE_ROOT, 'package.json'), {editorconfig: false})) ?? {};
for (const {file, text} of entries) {
  const options = (await prettier.resolveConfig(file, {editorconfig: false})) ?? packageOptions;
  out.push(await prettier.format(text, {...options, filepath: file}));
}
fs.writeFileSync(output, JSON.stringify(out));
