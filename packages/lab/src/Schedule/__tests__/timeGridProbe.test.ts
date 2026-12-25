// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeGridProbe.test.ts
 * @input timeGridProbe.restart.fixture.ts, run by Playwright in a temporary
 *   folder with a stand-in Storybook build
 * @output Proof that the JSON report keeps a reading that a test recorded
 *   before it failed, though the next test runs in a new worker
 * @position Guards record() in timeGridProbe.ts. The new worker rewrites the
 *   spec file's receipts, so each test's attachment is the durable copy.
 */

import {execFileSync, spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const PLAYWRIGHT = path.join(ROOT, 'node_modules/@playwright/test/cli.js');

interface ReportResult {
  readonly status: string;
  readonly workerIndex: number;
  readonly attachments: ReadonlyArray<{
    readonly name: string;
    readonly contentType: string;
    readonly body?: string;
  }>;
}

interface ReportSuite {
  readonly specs?: ReadonlyArray<{
    readonly title: string;
    readonly tests: ReadonlyArray<{readonly results: ReportResult[]}>;
  }>;
  readonly suites?: ReadonlyArray<ReportSuite>;
}

let dir: string;
let run: ReturnType<typeof spawnSync>;
let results: Map<string, ReportResult>;

function collect(suite: ReportSuite): void {
  for (const spec of suite.specs ?? []) {
    const result = spec.tests[0]?.results[0];
    if (result != null) {
      results.set(spec.title, result);
    }
  }
  for (const child of suite.suites ?? []) {
    collect(child);
  }
}

function readings(title: string): unknown[] {
  return (results.get(title)?.attachments ?? [])
    .filter(
      attachment =>
        attachment.name.startsWith('time-grid-') && attachment.body != null,
    )
    .map(
      attachment =>
        JSON.parse(Buffer.from(attachment.body ?? '', 'base64').toString())
          .measured,
    );
}

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-time-grid-probe-'));
  const storybook = path.join(dir, 'storybook');
  fs.mkdirSync(storybook);
  fs.writeFileSync(path.join(storybook, 'iframe.html'), '<!doctype html>\n');
  const report = path.join(dir, 'report.json');
  const config = path.join(dir, 'playwright.config.mjs');
  const settings = {
    testDir: HERE,
    testMatch: 'timeGridProbe.restart.fixture.ts',
    workers: 1,
    retries: 0,
    outputDir: path.join(dir, 'output'),
    reporter: [['json', {outputFile: report}]],
    // On a pull request in GitHub Actions, Playwright collects Git metadata
    // by default and fetches the base commit from the remote. The fetch can
    // stall, and its child process then holds this run open. The readings
    // need no Git metadata, so the run collects none.
    captureGitInfo: {commit: false, diff: false},
  };
  fs.writeFileSync(config, `export default ${JSON.stringify(settings)};\n`);
  // The fixture's readings and receipts land in the temporary folder; Git
  // still names the checkout's commit for each receipt.
  const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim();
  run = spawnSync(process.execPath, [PLAYWRIGHT, 'test', '--config', config], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      ASTRYX_STORYBOOK_DIR: storybook,
      GIT_DIR: gitDir,
      PLAYWRIGHT_JSON_OUTPUT_FILE: report,
    },
  });
  results = new Map();
  if (fs.existsSync(report)) {
    collect(JSON.parse(fs.readFileSync(report, 'utf8')));
  }
}, 120_000);

afterAll(() => {
  fs.rmSync(dir, {recursive: true, force: true});
});

describe('record() after a failed test', () => {
  it('runs the failing test and the next test in two workers', () => {
    expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(1);
    const failed = results.get('records a reading, then fails');
    const next = results.get('records a reading in the next worker');
    expect(failed?.status).toBe('failed');
    expect(next?.status).toBe('passed');
    expect(next?.workerIndex).not.toBe(failed?.workerIndex);
  });

  it('keeps the reading that the failed test recorded', () => {
    expect(readings('records a reading, then fails')).toEqual([{reading: 1}]);
  });

  it('keeps the reading that the next test recorded', () => {
    expect(readings('records a reading in the next worker')).toEqual([
      {reading: 2},
    ]);
  });
});
