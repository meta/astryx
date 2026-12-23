// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Fail a pull request that adds a Core component or hook with no
 *   example on its docsite page.
 *
 * @input  `api-changes.json` (cli.mjs `--changes`) and the docsite example
 *         index (`generate-data.mjs --example-index-only`)
 * @output each added Core component or hook whose page shows no example, and
 *         exit code 1 when there is one
 * @position scripts/api-report — reads the API delta of
 *           architecture:public-component-api INV24
 *
 * Usage:
 *   node scripts/api-report/docsite-examples.mjs \
 *     --changes api-changes.json --index docsite-example-index.json
 */

import * as fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const CORE = '@astryxdesign/core';

/**
 * The Core components and hooks the delta adds, with no docsite example.
 * A component may show a setup example; a hook needs a live one.
 * @param {{packages?: Array<{pkg: string, rows?: Array<{change: string,
 *   entry: string, item: string, member: string|null}>}>}} changes
 * @param {{packages?: Record<string, Record<string, {live: number,
 *   setup: number}>>}} index
 * @returns {Array<{name: string, kind: 'component'|'hook', reason: string}>}
 */
export function missingExamples(changes, index) {
  const pages = index.packages?.[CORE] ?? {};
  const seen = new Set();
  const missing = [];
  for (const pkg of changes.packages ?? []) {
    if (pkg.pkg !== CORE) continue;
    for (const row of pkg.rows ?? []) {
      if (row.change !== 'added' || row.member) continue;
      if (row.entry.startsWith('./internal/')) continue;
      const [kind, name] = row.item.split(' ');
      if ((kind !== 'component' && kind !== 'hook') || seen.has(name)) continue;
      seen.add(name);
      const page = pages[name];
      if (!page) missing.push({name, kind, reason: 'no docsite page'});
      else if (page.live === 0 && (kind === 'hook' || page.setup === 0))
        missing.push({name, kind, reason: 'page, no example'});
    }
  }
  return missing;
}

function main(argv) {
  const arg = flag => argv[argv.indexOf(flag) + 1];
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  const missing = missingExamples(read(arg('--changes')), read(arg('--index')));
  for (const m of missing)
    console.log(
      `::error title=Docsite example::${m.kind} ${m.name} is new in ${CORE} and its docsite page shows no example (${m.reason}). Add a live example block that names it in exampleFor${m.kind === 'component' ? ', or a setup example in its doc' : ''}.`,
    );
  console.log(
    missing.length
      ? `${missing.length} new Core component(s) or hook(s) without a docsite example.`
      : 'Every new Core component and hook has a docsite example.',
  );
  return missing.length ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  process.exit(main(process.argv.slice(2)));
