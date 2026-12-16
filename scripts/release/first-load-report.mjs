#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file first-load-report.mjs
 * @input The release version (empty for a pre-cut check of main), the
 *   repository's tags, and `pnpm size:pages --json` against the last stable
 *   tag, over the reference pages and one consumer-shaped entry
 * @output A Markdown report of each entry's first-load gzip, chunk count and
 *   module depth since that tag, written to a file and to the job summary.
 *   It never fails: a measurement that cannot run is written into the report,
 *   and the exit code stays 0 (spec:AST-030 FR34)
 * @position Run by ci.yml's release-first-load-report job beside the
 *   release-check. The release owner carries the report into the GitHub
 *   Release notes.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const REPO = path.resolve(import.meta.dirname, '../..');

/**
 * A consumer-shaped first load: the components an app's first screen
 * commonly imports together, beside the reference pages of
 * `architecture:component-import-boundaries` INV10.
 */
export const CONSUMER_ENTRY = [
  'SegmentedControl',
  'Button',
  'Tooltip',
  'Popover',
  'HoverCard',
  'ComplexSelector',
  'Field',
];

const STABLE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

/** How long the comparison may run before the report says it did not, ms. */
export const MEASURE_TIMEOUT_MS = 20 * 60_000;

function versionParts(version) {
  const match = STABLE_TAG.exec(`v${version}`);
  return match == null ? null : match.slice(1).map(Number);
}

function compareParts(a, b) {
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) {
      return a[index] - b[index];
    }
  }
  return 0;
}

/**
 * The newest stable `vX.Y.Z` tag, below `releaseVersion` when one is given.
 * A release branch is cut from main, and the last release tag sits on the
 * old release branch, so the tag comes from the tag list, not from history.
 */
export function lastStableTag(tags, releaseVersion = '') {
  const ceiling = releaseVersion === '' ? null : versionParts(releaseVersion);
  if (releaseVersion !== '' && ceiling == null) {
    throw new Error(`release version "${releaseVersion}" is not X.Y.Z`);
  }
  let best = null;
  for (const tag of tags) {
    const match = STABLE_TAG.exec(tag.trim());
    if (match == null) {
      continue;
    }
    const parts = match.slice(1).map(Number);
    if (ceiling != null && compareParts(parts, ceiling) >= 0) {
      continue;
    }
    if (best == null || compareParts(parts, best.parts) > 0) {
      best = {tag: tag.trim(), parts};
    }
  }
  return best?.tag ?? null;
}

function signed(value) {
  return `${value < 0 ? '−' : '+'}${Math.abs(value).toLocaleString('en-US')}`;
}

/** The report for a `size:pages --json` comparison against `baseTag`. */
export function formatFirstLoadReport(comparison, baseTag) {
  const lines = [
    `## First-load size vs ${baseTag}`,
    '',
    'Report only: first-load growth never fails or blocks the release.',
    '',
    '| Entry | Components | Gzip (B) | Change | First-load chunks | Module depth |',
    '| --- | --- | ---: | ---: | ---: | ---: |',
  ];
  for (const row of comparison.pages) {
    lines.push(
      `| ${row.page} | ${row.components.join(', ')} | ${row.head.gzip.toLocaleString('en-US')} | ${signed(row.delta.gzip)} | ${row.head.chunks} (${signed(row.delta.chunks)}) | ${row.head.moduleDepth} (${signed(row.delta.moduleDepth)}) |`,
    );
  }
  lines.push(
    '',
    'For the modules behind a change, run `pnpm size:matrix --chunks` with the same base.',
    '',
  );
  return lines.join('\n');
}

/** The report when no comparison could be made. */
function unmeasuredReport(reason) {
  return [
    '## First-load size',
    '',
    `Not measured: ${reason}`,
    '',
    'Report only: this never fails or blocks the release.',
    '',
  ].join('\n');
}

/**
 * The report for this check: picks the base tag and runs `measure` against
 * it. Any failure becomes the report's text, never a thrown error.
 */
export function buildReport({releaseVersion, tags, measure}) {
  let baseTag;
  try {
    baseTag = lastStableTag(tags, releaseVersion);
  } catch (error) {
    return unmeasuredReport(error.message);
  }
  if (baseTag == null) {
    return unmeasuredReport('no stable release tag to compare with.');
  }
  try {
    return formatFirstLoadReport(measure(baseTag), baseTag);
  } catch (error) {
    return unmeasuredReport(
      `the comparison with ${baseTag} did not run (${error.message}).`,
    );
  }
}

/** `pnpm size:pages` against `baseTag`, with the consumer entry added. */
function measureAgainst(baseTag) {
  const output = execFileSync(
    process.execPath,
    [
      path.join(REPO, 'scripts/measure-reference-pages.mjs'),
      '--base',
      baseTag,
      '--head',
      '.',
      '--page',
      `consumer=${CONSUMER_ENTRY.join(',')}`,
      '--json',
    ],
    {
      cwd: REPO,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: MEASURE_TIMEOUT_MS,
    },
  );
  return JSON.parse(output);
}

function parseArgs(argv) {
  const args = {releaseVersion: '', out: 'first-load-report.md'};
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--release-version') {
      args.releaseVersion = argv[++index] ?? '';
    } else if (argv[index] === '--out') {
      args.out = argv[++index] || args.out;
    }
  }
  return args;
}

/** Writes the report. Always returns 0: the report never blocks a release. */
export function main(argv, {measure = measureAgainst, tags} = {}) {
  const args = parseArgs(argv);
  let tagList = tags;
  if (tagList == null) {
    try {
      tagList = execFileSync('git', ['tag', '--list', 'v*'], {
        cwd: REPO,
        encoding: 'utf8',
      }).split('\n');
    } catch {
      tagList = [];
    }
  }
  const report = buildReport({
    releaseVersion: args.releaseVersion,
    tags: tagList,
    measure,
  });
  fs.writeFileSync(args.out, report);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
  }
  console.log(report);
  return 0;
}

if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = main(process.argv.slice(2));
}
