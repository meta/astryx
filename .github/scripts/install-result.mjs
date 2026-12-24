#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file install-result.mjs
 * @input Two installed trees (the pull request's head and its merge base with
 *   main, each from `pnpm install --frozen-lockfile --ignore-scripts
 *   --ignore-pnpmfile`) and the pull request's title and body
 * @output Which packages that link a command (`bin`) differ between the two
 *   installs, and which of them the pull request does not name; exit 1 when
 *   any is not named or the head's lockfile lost a package's `hasBin`
 * @position Run by install-result.yml when a pull request changes
 *   `pnpm-lock.yaml`, `pnpm-workspace.yaml` or a `package.json`
 *
 * A package that links a command puts a program on every developer's path, so
 * a new one is named in the pull request. Two sets are compared, by
 * `name@version`: the installed packages whose own `package.json` declares
 * `bin`, and the lockfile's `hasBin: true` entries. A name counts as named when
 * it appears in the title or body as a whole word ("react" does not name
 * "react-dom"). An installed package that declares `bin` while the head's
 * lockfile lacks its `hasBin` fails whatever the text says: pnpm links no
 * command for it, so the lockfile is wrong.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DEPENDENCY_FILE =
  /(^|\/)(pnpm-lock\.yaml|pnpm-workspace\.yaml|package\.json)$/;

/** Whether a pull request's changed paths reach its dependencies. */
export function changesDependencies(paths) {
  return paths.some(filePath => DEPENDENCY_FILE.test(filePath));
}

function declaresBin(manifest) {
  const bin = manifest?.bin;
  if (typeof bin === 'string') return bin.length > 0;
  return bin != null && typeof bin === 'object' && Object.keys(bin).length > 0;
}

/**
 * The installed packages whose own `package.json` declares `bin`, as
 * `name@version`, read from `<tree>/node_modules/.pnpm`: in each entry the
 * package itself is the one folder that is not a link.
 */
export function installedBinPackages(tree) {
  const store = path.join(tree, 'node_modules', '.pnpm');
  const found = new Set();
  for (const entry of fs.readdirSync(store, {withFileTypes: true})) {
    if (!entry.isDirectory() || entry.name === 'node_modules') continue;
    const modules = path.join(store, entry.name, 'node_modules');
    if (!fs.existsSync(modules)) continue;
    const candidates = [];
    for (const child of fs.readdirSync(modules, {withFileTypes: true})) {
      if (child.name.startsWith('@') && child.isDirectory()) {
        for (const scoped of fs.readdirSync(path.join(modules, child.name), {
          withFileTypes: true,
        })) {
          if (scoped.isDirectory())
            candidates.push(path.join(modules, child.name, scoped.name));
        }
      } else if (child.isDirectory()) {
        candidates.push(path.join(modules, child.name));
      }
    }
    for (const dir of candidates) {
      let manifest;
      try {
        manifest = JSON.parse(
          fs.readFileSync(path.join(dir, 'package.json'), 'utf8'),
        );
      } catch {
        continue;
      }
      if (manifest?.name && manifest?.version && declaresBin(manifest)) {
        found.add(`${manifest.name}@${manifest.version}`);
      }
    }
  }
  return found;
}

/** The lockfile's `packages:` entries marked `hasBin: true`, as `name@version`. */
export function lockfileHasBin(text) {
  const found = new Set();
  let inPackages = false;
  let current = null;
  for (const line of String(text).split(/\r?\n/)) {
    if (/^\S/.test(line)) {
      inPackages = line.startsWith('packages:');
      current = null;
      continue;
    }
    if (!inPackages) continue;
    const key = line.match(/^ {2}(['"]?)(.+?)\1:\s*$/);
    if (key) {
      current = key[2];
      continue;
    }
    if (current && /^ {4}hasBin: true\s*$/.test(line)) found.add(current);
  }
  return found;
}

/** The package name of a `name@version` key (a scoped name keeps its @). */
export function packageName(key) {
  const at = key.lastIndexOf('@');
  return at > 0 ? key.slice(0, at) : key;
}

/** Whether `text` names a package as a whole word. */
export function named(name, text) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return new RegExp(
    `(?<![A-Za-z0-9_@/.-])${escaped}(?![A-Za-z0-9_/-]|\\.[A-Za-z0-9])`,
  ).test(text);
}

/**
 * The comparison: each `name@version` that one side's bin set or `hasBin` set
 * has and the other lacks, whether the text names it, and the head's packages
 * that declare `bin` with no `hasBin` in its lockfile.
 */
export function compareInstalls({base, head, text}) {
  const changes = [];
  for (const [kind, before, after] of [
    ['declares bin', base.bins, head.bins],
    ['hasBin', base.hasBin, head.hasBin],
  ]) {
    for (const key of after)
      if (!before.has(key)) changes.push({key, kind, change: 'added'});
    for (const key of before)
      if (!after.has(key)) changes.push({key, kind, change: 'removed'});
  }
  changes.sort(
    (a, b) => a.key.localeCompare(b.key) || a.kind.localeCompare(b.kind),
  );
  for (const change of changes)
    change.named = named(packageName(change.key), text);
  // Only a loss the head brings: one the merge base already has is main's.
  const baseMissing = new Set(
    [...base.bins].filter(key => !base.hasBin.has(key)),
  );
  const missingHasBin = [...head.bins]
    .filter(key => !head.hasBin.has(key) && !baseMissing.has(key))
    .sort();
  const undisclosed = changes.filter(change => !change.named);
  return {
    changes,
    missingHasBin,
    undisclosed,
    ok: undisclosed.length === 0 && missingHasBin.length === 0,
  };
}

/** The result as lines a person reads. */
export function report(result, {baseDeps, headDeps} = {}) {
  const lines = [];
  if (baseDeps != null)
    lines.push(
      `installed packages: ${baseDeps} at the merge base, ${headDeps} at the head`,
    );
  for (const c of result.changes) {
    lines.push(
      `${c.change === 'added' ? '+' : '-'} ${c.key} (${c.kind})${c.named ? '' : '  NOT NAMED in the title or body'}`,
    );
  }
  if (result.missingHasBin.length > 0) {
    lines.push(
      `the head's lockfile has no hasBin for ${result.missingHasBin.length} installed package(s) that declare bin, so pnpm links no command for them: ${result.missingHasBin.slice(0, 10).join(', ')}${result.missingHasBin.length > 10 ? ', …' : ''}. Regenerate the lockfile with pnpm install --lockfile-only.`,
    );
  }
  lines.push(
    result.ok
      ? result.changes.length === 0
        ? 'install-result: no package that links a command changed'
        : 'install-result: every package that links a command and changed is named'
      : `install-result: ${result.undisclosed.length} unnamed change(s)${result.missingHasBin.length ? ' and a lockfile that lost hasBin' : ''}; name each package in the pull request body`,
  );
  return lines;
}

function storeCount(tree) {
  return fs
    .readdirSync(path.join(tree, 'node_modules', '.pnpm'))
    .filter(name => name !== 'node_modules' && name !== 'lock.yaml').length;
}

function side(tree) {
  return {
    bins: installedBinPackages(tree),
    hasBin: lockfileHasBin(
      fs.readFileSync(path.join(tree, 'pnpm-lock.yaml'), 'utf8'),
    ),
  };
}

function main(argv) {
  const value = name => {
    const at = argv.indexOf(name);
    return at === -1 ? undefined : argv[at + 1];
  };
  const baseTree = value('--base');
  const headTree = value('--head');
  const textFile = value('--text-file');
  if (!baseTree || !headTree || !textFile) {
    console.error(
      'usage: install-result.mjs --base <installed tree> --head <installed tree> --text-file <title and body>',
    );
    return 2;
  }
  const result = compareInstalls({
    base: side(baseTree),
    head: side(headTree),
    text: fs.readFileSync(textFile, 'utf8'),
  });
  for (const line of report(result, {
    baseDeps: storeCount(baseTree),
    headDeps: storeCount(headTree),
  }))
    console.log(line);
  return result.ok ? 0 : 1;
}

if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = main(process.argv.slice(2));
}
