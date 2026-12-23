#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file check-new-export-examples.mjs
 * @input The docsite's example index at the head
 *   (apps/docsite/scripts/generate-data.mjs), which names each page's docs
 *   file, and the base commit
 * @output One error for each Core component or hook page whose docs file is
 *   new since the base and that shows no example; exit 1 when there is one
 * @position CI step in the breaking-changeset job; guards
 *   architecture:knowledge-contracts INV34
 */

import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const CORE = '@astryxdesign/core';

/** The docs files that exist at a commit, from git. */
export function filesAt(ref) {
  const out = execFileSync(
    'git',
    ['ls-tree', '-r', '--name-only', ref, '--', 'packages/core/src'],
    {encoding: 'utf8', maxBuffer: 1 << 26},
  );
  return new Set(out.split('\n').filter(file => file.endsWith('.doc.mjs')));
}

/**
 * Core pages whose docs file is new since the base and whose page shows no
 * example: a hook needs a live one, a component a live or a setup one.
 */
export function missingExamples(index, baseFiles) {
  const missing = [];
  for (const [name, page] of Object.entries(index.packages?.[CORE] ?? {})) {
    if (page.doc == null || baseFiles.has(page.doc)) continue;
    if (page.live === 0 && (page.isHook || page.setup === 0)) {
      missing.push({name, kind: page.isHook ? 'hook' : 'component'});
    }
  }
  return missing;
}

function main(argv) {
  const arg = flag => argv[argv.indexOf(flag) + 1];
  const index = JSON.parse(fs.readFileSync(arg('--index'), 'utf8'));
  const missing = missingExamples(index, filesAt(arg('--base')));
  for (const m of missing)
    console.log(
      `::error title=Docsite example::${m.kind} ${m.name} is new in ${CORE} and its docsite page shows no example. Add a live example block that names it in exampleFor${m.kind === 'component' ? ', or a setup example in its doc' : ''}.`,
    );
  console.log(
    missing.length
      ? `${missing.length} new Core component(s) or hook(s) without a docsite example.`
      : 'Every new Core component and hook page shows an example.',
  );
  return missing.length ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  process.exit(main(process.argv.slice(2)));
