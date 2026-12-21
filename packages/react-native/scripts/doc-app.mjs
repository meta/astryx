#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Runs a Node command against the repository's example app (scripts/docApp.mjs: the folder the root `.doc-app` file names).
//   node scripts/doc-app.mjs [--test] <node arguments…>
// Each argument `@app` becomes the example app's folder and `@app/<path>` a path inside it; `--test` runs `node --test`.
// A checkout without the example app has nothing to run: the command prints that it skipped and exits 0.

import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {docAppFolder, REPO_ROOT} from './docApp.mjs';

const args = process.argv.slice(2);
const folder = docAppFolder();
if (!folder) {
  console.log(`doc-app: no example app in this checkout; skipped ${args.join(' ')}`);
  process.exit(0);
}
const app = path.join(REPO_ROOT, folder);
const resolved = args.map(arg => (arg === '@app' ? app : arg.startsWith('@app/') ? path.join(app, arg.slice('@app/'.length)) : arg));
const result = spawnSync(process.execPath, resolved, {stdio: 'inherit'});
process.exit(result.status ?? 1);
