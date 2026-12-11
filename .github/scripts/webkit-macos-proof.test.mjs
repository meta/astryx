// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file webkit-macos-proof.test.mjs
 * @input .github/workflows/webkit-macos-proof.yml and
 *   .github/scripts/webkit-macos-proof.mjs
 * @output Proof that the WebKit macOS proof starts only on a dispatch, reads
 *   the repository and nothing more, runs only the pull request's current
 *   head (a fork's only with the ci:run label), keeps no credentials in its
 *   checkouts, runs only the named specs on the WebKit project, and reports
 *   each spec under a title that says it is not Safari.app
 * @position Node coverage for the dispatch-only WebKit evidence workflow
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {
  MAX_SPECS,
  TITLE,
  parseSpecs,
  proofPasses,
  renderReport,
  specErrors,
  specResults,
  webkitVersion,
} from './webkit-macos-proof.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const source = fs.readFileSync(
  path.join(root, '.github/workflows/webkit-macos-proof.yml'),
  'utf8',
);
const workflow = yaml.parse(source);
const job = workflow.jobs.proof;
const step = name => job.steps.find(item => item.name === name);
const HEAD = 'a'.repeat(40);
const REPO = 'meta/astryx';

/**
 * Runs the head-check step's script with a fake `gh` that answers the pull
 * request read as the step's --jq query prints it: head SHA, head repository
 * ("-" for a deleted fork) and whether ci:run is set, joined by "|".
 */
function checkHead({pr = '123', headSha = HEAD, answer}) {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'webkit-proof-gh-'));
  try {
    fs.writeFileSync(
      path.join(bin, 'gh'),
      `#!/bin/bash\nprintf '%s\\n' "$FAKE_PULL"\n`,
      {mode: 0o755},
    );
    return spawnSync(
      'bash',
      ['-c', step("Check the pull request's head and label").run],
      {
        encoding: 'utf8',
        env: {
          PATH: `${bin}:${process.env.PATH}`,
          GH_TOKEN: 'unused',
          REPO,
          PR: pr,
          HEAD_SHA: headSha,
          FAKE_PULL: answer.join('|'),
        },
      },
    );
  } finally {
    fs.rmSync(bin, {recursive: true, force: true});
  }
}

describe('the WebKit macOS proof workflow', () => {
  it('starts only on a dispatch, with the three inputs, all required', () => {
    expect(Object.keys(workflow.on)).toEqual(['workflow_dispatch']);
    const inputs = workflow.on.workflow_dispatch.inputs;
    expect(Object.keys(inputs)).toEqual(['pr', 'head_sha', 'specs']);
    for (const input of Object.values(inputs))
      expect(input.required).toBe(true);
    expect(source).not.toContain('pull_request_target');
  });

  it('reads the repository and nothing more, and uses no secret', () => {
    expect(workflow.permissions).toEqual({contents: 'read'});
    expect(job.permissions).toBeUndefined();
    expect(source).not.toMatch(/secrets\./u);
  });

  it('checks the head and the fork label before any checkout', () => {
    expect(job.steps[0].name).toBe("Check the pull request's head and label");
    expect(job.steps[0].uses).toBeUndefined();
    expect(checkHead({answer: [HEAD, REPO, 'false']}).status).toBe(0);
  });

  it('stops when the pull request head moved', () => {
    const run = checkHead({answer: ['b'.repeat(40), REPO, 'true']});
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('moved');
  });

  it("runs a fork's head only with the ci:run label", () => {
    const unlabeled = checkHead({answer: [HEAD, 'someone/astryx', 'false']});
    expect(unlabeled.status).toBe(1);
    expect(unlabeled.stdout).toContain('no ci:run label');
    expect(checkHead({answer: [HEAD, 'someone/astryx', 'true']}).status).toBe(
      0,
    );
    // A deleted fork has no head repository ("-"); it needs the label too,
    // and runs with it.
    expect(checkHead({answer: [HEAD, '-', 'false']}).status).toBe(1);
    const deleted = checkHead({answer: [HEAD, '-', 'true']});
    expect(deleted.status).toBe(0);
    expect(deleted.stdout).toContain('head repository -');
  });

  it('refuses a head that is not a full SHA, and a pull request that is not a number', () => {
    expect(
      checkHead({headSha: 'abc123', answer: [HEAD, REPO, 'true']}).status,
    ).toBe(1);
    expect(checkHead({pr: '12; rm', answer: [HEAD, REPO, 'true']}).status).toBe(
      1,
    );
  });

  it('checks out the exact head, and keeps no credentials in either checkout', () => {
    const checkouts = job.steps.filter(item =>
      String(item.uses ?? '').startsWith('actions/checkout@'),
    );
    expect(checkouts).toHaveLength(2);
    for (const checkout of checkouts) {
      expect(checkout.with['persist-credentials']).toBe(false);
    }
    expect(step("Check out the pull request's head").with.ref).toBe(
      '${{ inputs.head_sha }}',
    );
    // The helper, and the two modules it imports, come from this workflow's
    // ref, not from the head under test.
    const helper = step('Check out the proof helper').with;
    expect(helper.ref).toBe('${{ github.sha }}');
    expect(helper['sparse-checkout'].trim().split('\n')).toEqual([
      '.github/scripts/webkit-macos-proof.mjs',
      '.github/scripts/webkit-a11y-report.mjs',
      '.github/scripts/lib/a11y-spec-files.mjs',
    ]);
  });

  it('runs only the named specs on the WebKit project, within thirty minutes, on macOS', () => {
    expect(job['runs-on']).toMatch(/^macos-/u);
    const run = step('Run the named specs on the WebKit project');
    expect(run['timeout-minutes']).toBeLessThanOrEqual(30);
    expect(run.run).toContain('--config playwright.config.ts --project webkit');
    expect(run.run).toContain('"${specs[@]}"');
    expect(step('Install Playwright WebKit').run).toBe(
      'npx playwright install webkit',
    );
  });

  it('keeps the proof seven days, replacing an earlier proof of the same head', () => {
    const upload = step('Upload the proof');
    expect(upload.uses).toMatch(/^actions\/upload-artifact@/u);
    expect(upload.with['retention-days']).toBe(7);
    expect(upload.with.overwrite).toBe(true);
  });

  it('never puts an input into a script: each reaches it through the environment', () => {
    for (const item of job.steps.filter(entry => entry.run)) {
      expect(item.run, item.name).not.toContain('${{');
    }
  });
});

describe('the WebKit macOS proof helper', () => {
  it('reads spec paths separated by commas or new lines, without blanks or repeats', () => {
    expect(parseSpecs('a.spec.ts, b.spec.ts\n\na.spec.ts\n')).toEqual([
      'a.spec.ts',
      'b.spec.ts',
    ]);
  });

  it('refuses paths outside packages/ or apps/, specs the WebKit project does not run, paths that climb, missing files, and more than the cap', () => {
    const exists = file =>
      file !== 'packages/core/src/Gone/__tests__/Gone.a11y.browser.spec.ts';
    expect(
      specErrors(
        ['packages/core/src/A/__tests__/A.a11y.browser.spec.ts'],
        exists,
      ),
    ).toEqual([]);
    expect(
      specErrors(['.github/scripts/x.a11y.browser.spec.ts'], exists)[0],
    ).toContain('not a spec file under packages/ or apps/');
    // Chromium-only, interaction and apps/ specs: the desktop WebKit project
    // (WEBKIT_A11Y_SPEC_GLOBS) does not run them, so they fail before setup.
    for (const spec of [
      'packages/core/src/A/__tests__/A.a11y.chromium.spec.ts',
      'packages/core/src/A/__tests__/A.interaction.spec.ts',
      'apps/storybook/stories/A.a11y.browser.spec.ts',
    ]) {
      expect(specErrors([spec], exists)[0], spec).toContain(
        'the desktop WebKit project does not run it',
      );
    }
    expect(
      specErrors(['packages/../etc/x.a11y.browser.spec.ts'], exists),
    ).toHaveLength(1);
    expect(
      specErrors(['/packages/core/x.a11y.browser.spec.ts'], exists),
    ).toHaveLength(1);
    expect(
      specErrors(
        ['packages/core/src/Gone/__tests__/Gone.a11y.browser.spec.ts'],
        exists,
      )[0],
    ).toContain('no such file');
    const many = Array.from(
      {length: MAX_SPECS + 1},
      (_, i) => `packages/core/src/S${i}/__tests__/S.a11y.browser.spec.ts`,
    );
    expect(specErrors(many, exists)[0]).toContain(`at most ${MAX_SPECS}`);
    expect(specErrors([], exists)).toEqual(['No spec path was given.']);
  });

  it("reads each spec's result from Playwright's JSON report: a test that did not run fails its spec", () => {
    const A = 'packages/core/src/A/__tests__/A.a11y.browser.spec.ts';
    const spec = (file, ...tests) => ({file, title: 'case', line: 1, tests});
    const test = (status, results, annotations = []) => ({
      status,
      results,
      annotations,
    });
    const pass = test('expected', [{status: 'passed'}]);
    const files = {
      [A]: [
        spec(A, pass),
        spec(A, test('skipped', [{status: 'skipped'}], [{type: 'skip'}])),
      ],
      B: [
        spec(
          'B',
          pass,
          test('unexpected', [{status: 'failed', error: {message: 'boom'}}]),
        ),
      ],
      C: [spec('C', test('flaky', [{status: 'failed'}, {status: 'passed'}]))],
      // The run stopped: one test passed, the next has no result.
      E: [spec('E', pass, test('skipped', []))],
      // A test cut by the run's end.
      F: [spec('F', pass, test('unexpected', [{status: 'interrupted'}]))],
      // A serial file skips its later tests after a failure, with no annotation.
      G: [spec('G', pass, test('skipped', [{status: 'skipped'}]))],
      // Every test skipped on purpose: nothing ran.
      H: [spec('H', test('skipped', [{status: 'skipped'}], [{type: 'fixme'}]))],
    };
    const report = {
      suites: Object.entries(files).map(([file, specs]) => ({
        title: file,
        file,
        specs,
      })),
      errors: [],
    };
    const results = specResults(report, [A, 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(results.rows.map(row => row.result)).toEqual([
      'passed',
      'failed',
      'flaky',
      'did not run',
      'failed',
      'failed',
      'failed',
      'did not run',
    ]);
    expect(results.rows[4].notRun).toBe(1);
    expect(proofPasses(results)).toBe(false);
    expect(proofPasses(specResults(report, [A]))).toBe(true);
  });

  it('passes no spec when the run stopped on an error or left no results', () => {
    const A = 'packages/core/src/A/__tests__/A.a11y.browser.spec.ts';
    const stopped = {
      suites: [
        {
          title: A,
          file: A,
          specs: [
            {
              file: A,
              title: 'case',
              line: 1,
              tests: [{status: 'expected', results: [{status: 'passed'}]}],
            },
          ],
        },
      ],
      errors: [{message: 'Error: webServer exited early'}],
    };
    const afterError = specResults(stopped, [A]);
    expect(afterError.errors).toEqual(['Error: webServer exited early']);
    // The spec's one test passed, but the run stopped on an error: the row
    // does not read passed.
    expect(afterError.rows[0].result).toBe('run stopped');
    expect(proofPasses(afterError)).toBe(false);
    const none = specResults(null, [A]);
    expect(none.why).toBe('the specs did not run to the end');
    expect(none.rows[0].result).toBe('did not run');
    expect(proofPasses(none)).toBe(false);
    const noTests = specResults({suites: [], errors: []}, [A]);
    expect(noTests.why).toContain('no test ran');
  });

  it("reads the WebKit build's own version from Playwright, and fails when WebKit does not launch", async () => {
    let closed = false;
    const load = async () => ({
      webkit: {
        launch: async () => ({
          version: () => '26.0',
          close: async () => {
            closed = true;
          },
        }),
      },
    });
    expect(await webkitVersion(load)).toBe('WebKit 26.0');
    expect(closed).toBe(true);
    const broken = async () => ({
      webkit: {
        launch: async () => {
          throw new Error('no WebKit');
        },
      },
    });
    await expect(webkitVersion(broken)).rejects.toThrow('no WebKit');
  });

  it('heads the report with a line that says it is not Safari.app, and lists the head, versions and specs', () => {
    expect(TITLE).toBe('Playwright WebKit on macOS (not Safari.app)');
    const report = renderReport({
      pr: '123',
      headSha: HEAD,
      macos: '15.5 (build 24F74)',
      playwright: 'Version 1.61.1',
      webkit: 'WebKit 26.0',
      results: {
        rows: [
          {spec: 'packages/a.spec.ts', result: 'passed', tests: 3, notRun: 0},
        ],
        errors: [],
        why: '',
      },
    });
    const [first] = report.split('\n');
    expect(first).toContain(TITLE);
    for (const text of [
      HEAD,
      '15.5 (build 24F74)',
      'Version 1.61.1',
      'WebKit 26.0',
      '| `packages/a.spec.ts` | passed | 3 | 0 |',
    ]) {
      expect(report).toContain(text);
    }
  });
});
