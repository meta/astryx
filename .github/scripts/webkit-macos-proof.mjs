#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file webkit-macos-proof.mjs
 * @input The dispatch's spec list (SPECS), and after the run Playwright's JSON
 *   results, the runner's macOS version and the Playwright install of the
 *   checkout under test
 * @output `specs`: the checked spec list, one path a line; `report`: a Markdown
 *   and JSON proof (head, macOS, Playwright, WebKit build, each spec's result)
 *   and a non-zero exit unless every spec passed and the WebKit build is known
 * @position The helper of .github/workflows/webkit-macos-proof.yml. The
 *   workflow takes it, and the two modules it imports, from its own ref, not
 *   from the pull request under test, so a head that predates it still runs.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {WEBKIT_A11Y_SPEC_GLOBS, globToRegExp} from './lib/a11y-spec-files.mjs';
import {noResultsReason, runErrorsOf, testsOf} from './webkit-a11y-report.mjs';

/** The report's first line: the proof is Playwright's WebKit, not Safari. */
export const TITLE = 'Playwright WebKit on macOS (not Safari.app)';

/** The most spec paths one dispatch runs. */
export const MAX_SPECS = 20;

const WEBKIT_SPEC_PATTERNS = WEBKIT_A11Y_SPEC_GLOBS.map(globToRegExp);

/**
 * The spec paths of the dispatch input, in order, without blanks or repeats.
 * @param {string} text paths separated by commas or new lines
 * @returns {string[]}
 */
export function parseSpecs(text) {
  const seen = new Set();
  for (const entry of String(text ?? '').split(/[\n,]/u)) {
    const spec = entry.trim();
    if (spec) seen.add(spec);
  }
  return [...seen];
}

/**
 * The reasons the spec list cannot run; empty when it can. A spec is a file
 * under packages/ or apps/ that the desktop WebKit project of
 * playwright.config.ts runs (WEBKIT_A11Y_SPEC_GLOBS) and that the checkout
 * has. The check runs before the install and build, so a wrong path costs no
 * macOS time.
 * @param {string[]} specs
 * @param {(file: string) => boolean} exists whether the checkout has the file
 * @returns {string[]}
 */
export function specErrors(specs, exists) {
  if (specs.length === 0) return ['No spec path was given.'];
  if (specs.length > MAX_SPECS) {
    return [
      `${specs.length} spec paths were given; one dispatch runs at most ${MAX_SPECS}.`,
    ];
  }
  const errors = [];
  for (const spec of specs) {
    const parts = spec.split('/');
    if (
      !/^(?:packages|apps)\//u.test(spec) ||
      parts.includes('..') ||
      parts.includes('.') ||
      parts.includes('')
    ) {
      errors.push(
        `${spec}: not a spec file under packages/ or apps/ (a repository-relative path).`,
      );
    } else if (!WEBKIT_SPEC_PATTERNS.some(pattern => pattern.test(spec))) {
      errors.push(
        `${spec}: the desktop WebKit project does not run it (it runs ${WEBKIT_A11Y_SPEC_GLOBS.join(', ')}).`,
      );
    } else if (!exists(spec)) {
      errors.push(`${spec}: the head under test has no such file.`);
    }
  }
  return errors;
}

/**
 * Each spec's result from Playwright's JSON report, through the WebKit
 * accessibility report's readers. A spec fails when a test failed, or when a
 * test did not run (the run stopped, a test was cut, or a serial file skipped
 * it after a failure). A spec with no test in the report did not run. A run
 * that left no results passes no spec. After a run-level error, a spec whose
 * tests all passed reads `run stopped`, because the run was not full.
 * @param {any} report Playwright's JSON report, or null when the run left none
 * @param {string[]} specs
 */
export function specResults(report, specs) {
  const errors = runErrorsOf(report);
  const why = noResultsReason(report, errors);
  const tests = report ? testsOf(report) : [];
  const rows = specs.map(spec => {
    const own = tests.filter(test => test.file === spec);
    const notRun = own.filter(
      test =>
        !test.ran || (test.status === 'skipped' && !test.skippedOnPurpose),
    );
    let result =
      /** @type {'passed' | 'failed' | 'flaky' | 'did not run' | 'run stopped'} */ (
        'passed'
      );
    if (why || own.length === 0 || own.every(test => test.skippedOnPurpose)) {
      result = 'did not run';
    } else if (
      own.some(test => test.status === 'unexpected') ||
      notRun.length > 0
    ) {
      result = 'failed';
    } else if (own.some(test => test.status === 'flaky')) {
      result = 'flaky';
    } else if (errors.length > 0) {
      result = 'run stopped';
    }
    return {spec, result, tests: own.length, notRun: notRun.length};
  });
  return {rows, errors, why};
}

/**
 * Whether the proof passes: every spec passed and nothing stopped the run.
 * @param {ReturnType<typeof specResults>} results
 */
export function proofPasses(results) {
  return (
    !results.why &&
    results.errors.length === 0 &&
    results.rows.every(row => row.result === 'passed')
  );
}

/**
 * The proof as Markdown, first line {@link TITLE}.
 * @param {{headSha: string, pr: string, macos: string, playwright: string, webkit: string, results: ReturnType<typeof specResults>}} proof
 * @returns {string}
 */
export function renderReport(proof) {
  const {rows, errors, why} = proof.results;
  const lines = [
    `## ${TITLE}`,
    '',
    `- Pull request: #${proof.pr}`,
    `- Head: \`${proof.headSha}\``,
    `- macOS: ${proof.macos}`,
    `- Playwright: ${proof.playwright}`,
    `- WebKit build: ${proof.webkit}`,
    '- Counts for desktop click-focus and WebKit evidence only; never for iOS, touch or real-Safari lines.',
  ];
  if (why) lines.push(`- No results: ${why}.`);
  else if (errors.length) {
    lines.push(
      `- The run stopped on ${errors.length === 1 ? 'an error' : `${errors.length} errors`}, so this is not a full run:`,
      ...errors.map(error => `  - ${error}`),
    );
  }
  lines.push(
    '',
    '| Spec | Result | Tests | Not run |',
    '| --- | --- | --- | --- |',
  );
  for (const row of rows) {
    lines.push(
      `| \`${row.spec}\` | ${row.result} | ${row.tests} | ${row.notRun} |`,
    );
  }
  return `${lines.join('\n')}\n`;
}

/**
 * The WebKit build's own version, from the Playwright install the checkout
 * under test resolves. Throws when it cannot launch WebKit: a proof must name
 * its build.
 * @param {() => Promise<any>} [load] loads Playwright
 * @returns {Promise<string>}
 */
export async function webkitVersion(load = () => import('playwright')) {
  const {webkit} = await load();
  const browser = await webkit.launch();
  try {
    return `WebKit ${browser.version()}`;
  } finally {
    await browser.close();
  }
}

/** @param {string} cmd @param {string[]} args */
function output(cmd, args) {
  try {
    return execFileSync(cmd, args, {encoding: 'utf8'}).trim();
  } catch {
    return 'unknown';
  }
}

/** @param {string[]} argv @param {string} name */
function flag(argv, name) {
  const at = argv.indexOf(`--${name}`);
  return at === -1 ? undefined : argv[at + 1];
}

async function main(argv) {
  const [command] = argv;
  if (command === 'specs') {
    const specs = parseSpecs(process.env.SPECS);
    const errors = specErrors(specs, file => fs.existsSync(file));
    for (const error of errors) console.log(`::error::${error}`);
    if (errors.length) return 1;
    fs.writeFileSync(String(flag(argv, 'out')), `${specs.join('\n')}\n`);
    console.log(`${specs.length} spec(s):\n${specs.join('\n')}`);
    return 0;
  }
  if (command === 'report') {
    const specs = parseSpecs(
      fs.readFileSync(String(flag(argv, 'specs')), 'utf8'),
    );
    const resultsFile = String(flag(argv, 'results'));
    const report = fs.existsSync(resultsFile)
      ? JSON.parse(fs.readFileSync(resultsFile, 'utf8'))
      : null;
    const results = specResults(report, specs);
    let webkit;
    let webkitKnown = true;
    try {
      webkit = await webkitVersion();
    } catch (error) {
      webkitKnown = false;
      webkit = `not known: WebKit did not launch (${error instanceof Error ? error.message.split('\n')[0] : error})`;
    }
    const proof = {
      headSha: String(process.env.HEAD_SHA ?? ''),
      pr: String(process.env.PR ?? ''),
      macos: `${output('sw_vers', ['-productVersion'])} (build ${output('sw_vers', ['-buildVersion'])})`,
      playwright: output('pnpm', ['exec', 'playwright', '--version']),
      webkit,
      results,
    };
    const out = String(flag(argv, 'out'));
    fs.mkdirSync(out, {recursive: true});
    const markdown = renderReport(proof);
    fs.writeFileSync(path.join(out, 'report.md'), markdown);
    fs.writeFileSync(
      path.join(out, 'report.json'),
      `${JSON.stringify({title: TITLE, ...proof, passed: proofPasses(results) && webkitKnown}, null, 2)}\n`,
    );
    if (process.env.GITHUB_STEP_SUMMARY) {
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
    }
    console.log(markdown);
    return proofPasses(results) && webkitKnown ? 0 : 1;
  }
  console.error(
    'usage: webkit-macos-proof.mjs specs --out <file> | report --specs <file> --results <file> --out <dir>',
  );
  return 2;
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = await main(process.argv.slice(2));
}
