#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Format drift: the unformatted TypeScript and Markdown files on a branch.
 * @input `--files <file>`: the files Prettier lists as unformatted
 *   (`--list-different`), one per line; `--root <dir>` (the checkout,
 *   default the repository); `--rev <ref>` (default HEAD); `--summary <file>`
 *   (default `GITHUB_STEP_SUMMARY`).
 * @output A summary and `::error::` or `::warning::` lines. Exit 1 when a file
 *   that ships to no consumer and is no record is unformatted; a shipped file
 *   or a record only warns.
 * @position The weekly `format-drift.yml`. Lint checks only the files a pull
 *   request changes, with these patterns, so an unformatted file lands quietly
 *   and fails the next pull request that touches it. A shipped file is left to
 *   the next change to its package, because Changeset coverage counts any edit
 *   to it as shipping; changeset-coverage's own classifier decides which is
 *   which, so the two never disagree. A record is left to the next change to
 *   it too, because any edit to it needs its owner's approval.
 */

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {
  classifyPath,
  gitTree,
} from '../../scripts/release/changeset-coverage.mjs';

const require = createRequire(import.meta.url);
const {isKnowledgeRecordPath} = require('./change-scope.cjs');

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

/** The one command that formats `files`, each path quoted for a shell. */
export function fixCommand(files) {
  return `pnpm exec prettier --write ${files
    .map(file => `'${file.replaceAll("'", "'\\''")}'`)
    .join(' ')}`;
}

/**
 * Splits unformatted files into those anyone can format (`fail`) and those a
 * formatting-only change cannot take alone (`warn`): a file that ships to
 * consumers needs a Changeset, and a record needs its owner's approval.
 * @param {string[]} files
 * @param {{tree: object}} at the tree the files are in
 */
export function splitDrift(files, {tree}) {
  let config = {};
  try {
    config = JSON.parse(tree.read('.changeset/config.json') ?? '{}');
  } catch {
    config = {};
  }
  const fail = [];
  const warn = [];
  for (const file of files) {
    const verdict = classifyPath(file, {tree, config});
    if (verdict.ships) warn.push({file, package: verdict.package});
    else if (isKnowledgeRecordPath(file)) warn.push({file, record: true});
    else fail.push({file});
  }
  return {fail, warn};
}

/** The step summary and the annotation lines for a split. */
export function renderDrift({fail, warn}) {
  const lines = ['## Format drift', ''];
  const annotations = [];
  if (fail.length === 0 && warn.length === 0) {
    lines.push(
      "Every TypeScript and Markdown file is formatted with the repository's Prettier settings.",
    );
    return {summary: `${lines.join('\n')}\n`, annotations};
  }
  if (fail.length > 0) {
    const files = fail.map(entry => entry.file);
    lines.push(
      `**${files.length} file(s) are not formatted.** Lint fails the next pull request that changes one of them. None ships to consumers or is a record, so the fix needs no Changeset and no owner approval:`,
      '',
      ...files.map(file => `- \`${file}\``),
      '',
      'Fix: run this, commit, and open a pull request:',
      '',
      '```',
      fixCommand(files),
      '```',
      '',
    );
    annotations.push(
      `::error title=Format drift::${files.length} unformatted file(s) that ship to no consumer and are no record. Fix: ${fixCommand(files)}`,
    );
  }
  if (warn.length > 0) {
    const files = warn.map(entry => entry.file);
    lines.push(
      `${files.length} unformatted file(s) ship to consumers or are records, so a formatting-only change to them needs a Changeset or the record owner's approval. The next pull request that changes each one formats it:`,
      '',
      ...warn.map(
        entry =>
          `- \`${entry.file}\` (${entry.record ? 'record' : entry.package})`,
      ),
      '',
      `To format them anyway: \`${fixCommand(files)}\`, with a Changeset naming each package and the owner's approval for each record.`,
      '',
    );
    annotations.push(
      `::warning title=Format drift (shipped or record)::${files.length} unformatted shipped or record file(s): ${files.join(', ')}`,
    );
  }
  return {summary: `${lines.join('\n')}\n`, annotations};
}

/** @param {string[]} argv */
export function main(argv = process.argv.slice(2), env = process.env) {
  const {values} = parseArgs({
    args: argv,
    options: {
      files: {type: 'string'},
      root: {type: 'string', default: ROOT},
      rev: {type: 'string', default: 'HEAD'},
      summary: {type: 'string'},
    },
  });
  if (!values.files) {
    console.error(
      'usage: format-drift.mjs --files <file> [--root <dir>] [--rev <ref>] [--summary <file>]',
    );
    return 2;
  }
  const files = fs
    .readFileSync(values.files, 'utf8')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
  const split = splitDrift(files, {
    tree: gitTree(path.resolve(values.root), values.rev),
  });
  const {summary, annotations} = renderDrift(split);
  for (const line of annotations) console.log(line);
  process.stdout.write(summary);
  const summaryFile = values.summary ?? env.GITHUB_STEP_SUMMARY;
  if (summaryFile) fs.appendFileSync(summaryFile, summary);
  return split.fail.length > 0 ? 1 : 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exitCode = main();
}
