#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file webkit-macos-proof.mjs
 * @input The dispatch's spec list (SPECS), and after the run Playwright's JSON
 *   results, the runner's macOS version and the Playwright install of the
 *   checkout under test
 * @output `specs`: the checked spec list, one path a line; `report`: a Markdown
 *   and JSON proof (head, macOS, Playwright, WebKit build, each spec's result)
 *   and a non-zero exit unless every spec passed
 * @position The helper of .github/workflows/webkit-macos-proof.yml. The
 *   workflow takes it from its own ref, not from the pull request under test,
 *   so a head that predates it still runs.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

/** The report's first line: the proof is Playwright's WebKit, not Safari. */
export const TITLE = 'Playwright WebKit on macOS (not Safari.app)';

/** The most spec paths one dispatch runs. */
export const MAX_SPECS = 20;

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
 * The reasons the spec list cannot run; empty when it can. A spec is a test
 * file under packages/ or apps/ that the checkout has.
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
      !/^(?:packages|apps)\/[\w@.\-/]+\.spec\.(?:ts|tsx|mjs|js)$/u.test(spec) ||
      parts.includes('..') ||
      parts.includes('.') ||
      parts.includes('')
    ) {
      errors.push(
        `${spec}: not a spec file under packages/ or apps/ (a relative path ending in .spec.ts).`,
      );
    } else if (!exists(spec)) {
      errors.push(`${spec}: the head under test has no such file.`);
    }
  }
  return errors;
}

/**
 * Each spec's result in Playwright's JSON report. A spec that no test of the
 * report comes from did not run (the WebKit project does not match it, or a
 * filter found nothing).
 * @param {any} results Playwright's JSON report
 * @param {string[]} specs
 * @returns {Array<{spec: string, result: 'passed' | 'failed' | 'flaky' | 'did not run', tests: number}>}
 */
export function specResults(results, specs) {
  /** @type {Map<string, string[]>} */
  const byFile = new Map();
  const visit = (/** @type {any} */ suite) => {
    for (const child of suite?.suites ?? []) visit(child);
    for (const spec of suite?.specs ?? []) {
      const file = String(spec.file ?? suite.file ?? '');
      for (const test of spec.tests ?? []) {
        const statuses = byFile.get(file) ?? [];
        statuses.push(String(test.status ?? 'unexpected'));
        byFile.set(file, statuses);
      }
    }
  };
  for (const suite of results?.suites ?? []) visit(suite);
  return specs.map(spec => {
    const statuses = [...byFile]
      .filter(
        ([file]) =>
          file === spec ||
          spec.endsWith(`/${file}`) ||
          file.endsWith(`/${spec}`),
      )
      .flatMap(([, list]) => list);
    const ran = statuses.filter(status => status !== 'skipped');
    let result = /** @type {'passed' | 'failed' | 'flaky' | 'did not run'} */ (
      'passed'
    );
    if (ran.length === 0) result = 'did not run';
    else if (ran.includes('unexpected')) result = 'failed';
    else if (ran.includes('flaky')) result = 'flaky';
    return {spec, result, tests: statuses.length};
  });
}

/**
 * The proof as Markdown, first line {@link TITLE}.
 * @param {{headSha: string, pr: string, macos: string, playwright: string, webkit: string, rows: ReturnType<typeof specResults>, note?: string}} proof
 * @returns {string}
 */
export function renderReport(proof) {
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
  if (proof.note) lines.push(`- Note: ${proof.note}`);
  lines.push('', '| Spec | Result | Tests |', '| --- | --- | --- |');
  for (const row of proof.rows) {
    lines.push(`| \`${row.spec}\` | ${row.result} | ${row.tests} |`);
  }
  return `${lines.join('\n')}\n`;
}

/** @param {string} cmd @param {string[]} args */
function output(cmd, args) {
  try {
    return execFileSync(cmd, args, {encoding: 'utf8'}).trim();
  } catch {
    return 'unknown';
  }
}

/**
 * The WebKit build's own version, from the Playwright install of the
 * checkout in `cwd`.
 * @param {string} cwd
 */
async function webkitVersion(cwd) {
  try {
    const require = createRequire(path.join(cwd, 'package.json'));
    const {webkit} = await import(
      pathToFileURL(require.resolve('@playwright/test')).href
    );
    const browser = await webkit.launch();
    try {
      return `WebKit ${browser.version()}`;
    } finally {
      await browser.close();
    }
  } catch (error) {
    return `unknown (${error instanceof Error ? error.message.split('\n')[0] : error})`;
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
    const results = fs.existsSync(resultsFile)
      ? JSON.parse(fs.readFileSync(resultsFile, 'utf8'))
      : null;
    const rows = specResults(results, specs);
    const proof = {
      headSha: String(process.env.HEAD_SHA ?? ''),
      pr: String(process.env.PR ?? ''),
      macos: `${output('sw_vers', ['-productVersion'])} (build ${output('sw_vers', ['-buildVersion'])})`,
      playwright: output('pnpm', ['exec', 'playwright', '--version']),
      webkit: await webkitVersion(process.cwd()),
      rows,
      note: results
        ? undefined
        : 'Playwright wrote no results, so no spec ran.',
    };
    const out = String(flag(argv, 'out'));
    fs.mkdirSync(out, {recursive: true});
    const markdown = renderReport(proof);
    fs.writeFileSync(path.join(out, 'report.md'), markdown);
    fs.writeFileSync(
      path.join(out, 'report.json'),
      `${JSON.stringify({title: TITLE, ...proof}, null, 2)}\n`,
    );
    if (process.env.GITHUB_STEP_SUMMARY) {
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
    }
    console.log(markdown);
    return rows.every(row => row.result === 'passed') ? 0 : 1;
  }
  console.error(
    'usage: webkit-macos-proof.mjs specs --out <file> | report --specs <file> --results <file> --out <dir>',
  );
  return 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await main(process.argv.slice(2));
}
