// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file rule-baseline.mjs
 * @description Writes (or, with --check, verifies) a rule's baseline: the
 * violations, per repo-relative file, that existed when the repository config
 * began enforcing it. The rule takes the baseline as `{baseline, root}` and
 * reports only what it does not list. Shared by each rule's
 * `<rule>.baseline.mjs` so the write and `--check` flows stay one, and by the
 * rules that spend a counted baseline (`baselineAllowance`).
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {ESLint} from 'eslint';

/**
 * The allowance a baselined rule spends as it reports, for the file being
 * linted. The rule's options are `{baseline, root}`: `baseline` maps a file,
 * relative to `root` (the repository root; default: the directory ESLint runs
 * from), to its entries. Each entry allows as many reports as it is listed;
 * the next one is reported. Returns `isAllowed(entry)`, which spends one
 * allowance when one is left. Shared by every rule that takes a counted
 * baseline, so matching stays one implementation.
 *
 * @param {import('eslint').Rule.RuleContext} context
 * @returns {(entry: string) => boolean}
 */
export function baselineAllowance(context) {
  const options = context.options[0] ?? {};
  const root = options.root ?? context.cwd;
  const filename = context.filename ?? context.getFilename();
  const relative = path.relative(root, filename).split(path.sep).join('/');
  const left = new Map();
  for (const entry of options.baseline?.[relative] ?? []) {
    left.set(entry, (left.get(entry) ?? 0) + 1);
  }
  return entry => {
    const count = left.get(entry) ?? 0;
    if (count === 0) {
      return false;
    }
    left.set(entry, count - 1);
    return true;
  };
}

/**
 * Whether a written baseline passes `--check` against the one found now.
 * Without `allowStale` the two must be equal. With it, the check passes while
 * the written baseline lists every found entry, per file, at least as many
 * times; an entry the source no longer has is stale and only counted.
 *
 * @param {Record<string, string[]>} listed the written baseline
 * @param {Record<string, string[]>} found the baseline the source gives now
 * @param {{allowStale?: boolean}} [options]
 * @returns {{ok: boolean, stale: number}}
 */
export function checkBaseline(listed, found, {allowStale = false} = {}) {
  if (!allowStale) {
    return {ok: JSON.stringify(listed) === JSON.stringify(found), stale: 0};
  }
  let ok = true;
  let stale = 0;
  for (const file of new Set([...Object.keys(listed), ...Object.keys(found)])) {
    const left = new Map();
    for (const entry of listed[file] ?? []) {
      left.set(entry, (left.get(entry) ?? 0) + 1);
    }
    for (const entry of found[file] ?? []) {
      const count = left.get(entry) ?? 0;
      if (count === 0) {
        ok = false;
      } else {
        left.set(entry, count - 1);
      }
    }
    for (const count of left.values()) {
      stale += count;
    }
  }
  return {ok, stale};
}

/** A renamed file keeps its baseline under the old path, so its sites fail. */
const RENAMED =
  'if this file was renamed, remove its spec citations (they are no longer allowed)';

/**
 * The sites a change adds against its merge base, per file and entry: how
 * many more times `head` lists an entry than `base` does. A stale entry still
 * allows a site of its kind, so `--check --base` fails on these; only sites
 * the merge base had stay allowed.
 *
 * @param {Record<string, string[]>} base the entries each file has at the merge base
 * @param {Record<string, string[]>} head the entries each file has now
 * @returns {{file: string, entry: string, added: number}[]}
 */
export function grownEntries(base, head) {
  const grown = [];
  for (const [file, entries] of Object.entries(head)) {
    const before = new Map();
    for (const entry of base[file] ?? []) {
      before.set(entry, (before.get(entry) ?? 0) + 1);
    }
    const now = new Map();
    for (const entry of entries) {
      now.set(entry, (now.get(entry) ?? 0) + 1);
    }
    for (const [entry, count] of now) {
      const added = count - (before.get(entry) ?? 0);
      if (added > 0) {
        grown.push({file, entry, added});
      }
    }
  }
  return grown;
}

/**
 * The files the working tree changes against the commit `base`, committed or
 * not, so a local run sees an edit before it is committed.
 *
 * @param {string} root
 * @param {string} base
 * @returns {string[]}
 */
export function changedSince(root, base) {
  return execFileSync(
    'git',
    ['-C', root, 'diff', '--name-only', '--no-renames', base],
    {encoding: 'utf8'},
  )
    .split('\n')
    .filter(Boolean);
}

/**
 * Each of `files` as the commit `ref` has it, linted by `lintText(text,
 * filePath)` into its entries. A file `ref` does not have has none.
 *
 * @param {{root: string, ref: string, files: string[], lintText: (text: string, filePath: string) => Promise<string[]>}} options
 * @returns {Promise<Record<string, string[]>>}
 */
export async function entriesAt({root, ref, files, lintText}) {
  const entries = {};
  for (const file of files) {
    let text;
    try {
      text = execFileSync('git', ['-C', root, 'show', `${ref}:${file}`], {
        encoding: 'utf8',
        maxBuffer: 1 << 26,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
    } catch {
      entries[file] = [];
      continue;
    }
    entries[file] = await lintText(text, path.join(root, file));
  }
  return entries;
}

/**
 * Lint `targets` with the repository config and an empty baseline, so every
 * violation in `scope` is reported, then write or check `baselineFile`.
 *
 * `entryFromMessage` turns a report into its baseline entry. With `unique`,
 * an entry is listed once per file; without it, once per report, so the rule
 * can allow exactly that many. With `allowStale`, `--check` ignores entries
 * the source no longer has (checkBaseline), and `--check --base <commit>`
 * also fails on a site a changed file adds against that commit
 * (grownEntries), so a stale entry never allows a new site.
 */
export async function runRuleBaseline({
  ruleId,
  scope,
  targets,
  baselineFile,
  entryFromMessage,
  unique,
  noun,
  allowStale = false,
  argv = process.argv,
}) {
  const root = path.resolve(import.meta.dirname, '../..');
  const name = ruleId.replace(/^@astryx\//, '');
  const eslint = new ESLint({
    cwd: root,
    // Some packages' sources are ignored by the repo config entirely.
    errorOnUnmatchedPattern: false,
    ruleFilter: ({ruleId: id}) => id === ruleId,
    overrideConfig: [
      {
        files: scope.files,
        ignores: scope.ignores,
        rules: {[ruleId]: ['error', {baseline: {}, root}]},
      },
    ],
  });
  const results = await eslint.lintFiles(targets);
  /** @param {import('eslint').ESLint.LintResult} result */
  const entriesOf = result =>
    result.messages
      .filter(message => message.ruleId === ruleId)
      .map(message => entryFromMessage(message.message))
      .filter(entry => entry != null);

  const found = new Map();
  for (const result of results) {
    const entries = entriesOf(result);
    if (entries.length === 0) {
      continue;
    }
    const file = path.relative(root, result.filePath).split(path.sep).join('/');
    found.set(file, [...(found.get(file) ?? []), ...entries]);
  }
  const baseline = Object.fromEntries(
    [...found.keys()]
      .sort()
      .map(file => [
        file,
        (unique ? [...new Set(found.get(file))] : found.get(file)).sort(),
      ]),
  );

  if (argv.includes('--check')) {
    const current = fs.readFileSync(baselineFile, 'utf8');
    const {ok, stale} = checkBaseline(JSON.parse(current), baseline, {
      allowStale,
    });
    if (!ok) {
      console.error(
        allowStale
          ? `${name}: a file has a site the baseline does not list; remove it. A renamed file's baseline stays with its old path: ${RENAMED}.`
          : `${name} baseline is out of date; run this script without --check.`,
      );
      process.exit(1);
    }
    const baseAt = argv.indexOf('--base');
    if (allowStale && baseAt !== -1) {
      const base = argv[baseAt + 1];
      const listed = JSON.parse(current);
      const files = changedSince(root, base).filter(
        file => listed[file] && baseline[file],
      );
      const atBase = await entriesAt({
        root,
        ref: base,
        files,
        lintText: async (text, filePath) =>
          entriesOf((await eslint.lintText(text, {filePath}))[0]),
      });
      const grown = grownEntries(
        atBase,
        Object.fromEntries(files.map(file => [file, baseline[file]])),
      );
      if (grown.length > 0) {
        for (const {file, entry, added} of grown) {
          console.error(
            `${file}: ${added} new \`${entry}\` site(s) since ${base}.`,
          );
        }
        console.error(
          `${name}: a baseline entry allows only a site the merge base had; remove the new ones, and ${RENAMED}.`,
        );
        process.exit(1);
      }
    }
    if (stale > 0) {
      console.log(
        `${stale} ${noun} in the baseline no longer exist; running this script without --check prunes them.`,
      );
    }
    console.log(`${name} baseline is up to date.`);
    return;
  }
  fs.writeFileSync(baselineFile, `${JSON.stringify(baseline, null, 2)}\n`);
  const count = Object.values(baseline).reduce((n, list) => n + list.length, 0);
  console.log(
    `Wrote ${count} ${noun} in ${found.size} files to ${path.relative(root, baselineFile)}.`,
  );
}
