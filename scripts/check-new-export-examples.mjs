#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file check-new-export-examples.mjs
 * @input The docsite's example index at the head
 *   (apps/docsite/scripts/generate-data.mjs), which names each page's docs
 *   file; Core's files, exports keys and hooks barrel at the base and the head
 * @output One error for each new Core component or hook with no docs page or
 *   no example on its page; exit 1 when there is one
 * @position CI step in the breaking-changeset job; guards
 *   architecture:knowledge-contracts INV34
 */

import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const CORE = '@astryxdesign/core';

const git = (...args) =>
  execFileSync('git', args, {encoding: 'utf8', maxBuffer: 1 << 26});

/**
 * What a commit holds for the check: Core's source files, its `exports` keys,
 * the hook names `hooks/index.ts` exports, and every name a Core docs file
 * declares (its file name and each `name:` in it).
 */
export function coreAt(ref) {
  const files = git(
    'ls-tree',
    '-r',
    '--name-only',
    ref,
    '--',
    'packages/core/src',
  );
  const pkg = JSON.parse(git('show', `${ref}:packages/core/package.json`));
  const barrel = git('show', `${ref}:packages/core/src/hooks/index.ts`);
  const hooks = [...barrel.matchAll(/^export\s*\{([^}]*)\}/gm)].flatMap(
    m => m[1].match(/\buse[A-Z]\w*/g) ?? [],
  );
  const docs = files.split('\n').filter(file => file.endsWith('.doc.mjs'));
  const declared = git(
    'grep',
    '-h',
    '-o',
    '-E',
    'name: *[\'"](use[A-Z]|[A-Z])[A-Za-z0-9]*[\'"]',
    ref,
    '--',
    ...docs,
  );
  const names = [
    ...docs.map(file =>
      file
        .split('/')
        .pop()
        .replace(/\.doc\.mjs$/, ''),
    ),
    ...declared
      .split('\n')
      .map(line => line.replace(/^.*name: *['"]|['"]$/g, '')),
  ];
  return {
    names: new Set(names.map(name => name.replace(/^XDS/, ''))),
    files: new Set(files.split('\n')),
    entries: new Set(Object.keys(pkg.exports ?? {})),
    hooks: new Set(hooks),
  };
}

/**
 * New Core components and hooks with no docs page, or whose page shows no
 * example: a hook needs a live one, a component a live or a setup one. A page
 * is new when its docs file is new and no docs file at the base declares its
 * name, so a moved or renamed docs file is not a new page; a component entry `./Name` with its own
 * `Name/Name.tsx` and a hook `hooks/index.ts` exports are new when the base
 * lacks them.
 */
export function missingExamples(index, base, head) {
  const pages = index.packages?.[CORE] ?? {};
  const missing = [];
  for (const [name, page] of Object.entries(pages)) {
    if (page.doc == null || base.files.has(page.doc) || base.names.has(name))
      continue;
    if (page.live === 0 && (page.isHook || page.setup === 0)) {
      missing.push({name, kind: page.isHook ? 'hook' : 'component'});
    }
  }
  const docDirs = new Set(
    Object.values(pages).map(page =>
      page.doc?.split('/').slice(0, 4).join('/'),
    ),
  );
  for (const entry of head.entries) {
    const name = /^\.\/([A-Z]\w*)$/.exec(entry)?.[1];
    const dir = `packages/core/src/${name}`;
    if (name == null || base.entries.has(entry)) continue;
    if (!head.files.has(`${dir}/${name}.tsx`)) continue;
    if (!pages[name] && !docDirs.has(dir))
      missing.push({name, kind: 'component', noPage: true});
  }
  for (const name of head.hooks) {
    if (!base.hooks.has(name) && !pages[name])
      missing.push({name, kind: 'hook', noPage: true});
  }
  return missing;
}

function main(argv) {
  const arg = flag => argv[argv.indexOf(flag) + 1];
  const index = JSON.parse(fs.readFileSync(arg('--index'), 'utf8'));
  const missing = missingExamples(index, coreAt(arg('--base')), coreAt('HEAD'));
  for (const m of missing)
    console.log(
      `::error title=Docsite example::${m.kind} ${m.name} is new in ${CORE} and ${m.noPage ? 'has no docs page' : 'its docsite page shows no example'}. Add a docs entry if it has none, and a live example block that names it in exampleFor${m.kind === 'component' ? ', or a setup example in its doc' : ''}.`,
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
