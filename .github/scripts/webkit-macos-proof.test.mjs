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
  renderReport,
  specErrors,
  specResults,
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
 * request read with one tab-separated line.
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
          FAKE_PULL: answer.join('\t'),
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
    // A deleted fork has no head repository; it needs the label too.
    expect(checkHead({answer: [HEAD, '', 'false']}).status).toBe(1);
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
    // The helper comes from this workflow's ref, not from the head under test.
    expect(step('Check out the proof helper').with.ref).toBe(
      '${{ github.sha }}',
    );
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

  it('refuses paths outside packages/ or apps/, paths that climb, missing files, and more than the cap', () => {
    const exists = file =>
      file !== 'packages/core/src/Gone.a11y.browser.spec.ts';
    expect(
      specErrors(['packages/core/src/A/A.a11y.browser.spec.ts'], exists),
    ).toEqual([]);
    expect(specErrors(['.github/scripts/x.spec.ts'], exists)[0]).toContain(
      'not a spec file under packages/ or apps/',
    );
    expect(specErrors(['packages/../etc/x.spec.ts'], exists)).toHaveLength(1);
    expect(specErrors(['/packages/core/x.spec.ts'], exists)).toHaveLength(1);
    expect(specErrors(['packages/core/src/A/A.tsx'], exists)).toHaveLength(1);
    expect(
      specErrors(['packages/core/src/Gone.a11y.browser.spec.ts'], exists)[0],
    ).toContain('no such file');
    const many = Array.from(
      {length: MAX_SPECS + 1},
      (_, i) => `packages/core/src/S${i}.a11y.browser.spec.ts`,
    );
    expect(specErrors(many, exists)[0]).toContain(`at most ${MAX_SPECS}`);
    expect(specErrors([], exists)).toEqual(['No spec path was given.']);
  });

  it("reads each spec's result from Playwright's JSON report, and names a spec that did not run", () => {
    const results = {
      suites: [
        {
          file: 'packages/core/src/A/A.a11y.browser.spec.ts',
          specs: [
            {
              file: 'packages/core/src/A/A.a11y.browser.spec.ts',
              tests: [{status: 'expected'}],
            },
          ],
          suites: [
            {
              specs: [
                {
                  file: 'packages/core/src/A/A.a11y.browser.spec.ts',
                  tests: [{status: 'skipped'}],
                },
              ],
            },
          ],
        },
        {
          file: 'packages/core/src/B/B.a11y.browser.spec.ts',
          specs: [
            {
              file: 'packages/core/src/B/B.a11y.browser.spec.ts',
              tests: [{status: 'expected'}, {status: 'unexpected'}],
            },
          ],
        },
        {
          file: 'packages/core/src/C/C.a11y.browser.spec.ts',
          specs: [
            {
              file: 'packages/core/src/C/C.a11y.browser.spec.ts',
              tests: [{status: 'flaky'}],
            },
          ],
        },
      ],
    };
    expect(
      specResults(results, [
        'packages/core/src/A/A.a11y.browser.spec.ts',
        'packages/core/src/B/B.a11y.browser.spec.ts',
        'packages/core/src/C/C.a11y.browser.spec.ts',
        'packages/core/src/D/D.a11y.chromium.spec.ts',
      ]).map(row => row.result),
    ).toEqual(['passed', 'failed', 'flaky', 'did not run']);
    expect(specResults(null, ['packages/x.spec.ts'])[0].result).toBe(
      'did not run',
    );
  });

  it('heads the report with a line that says it is not Safari.app, and lists the head, versions and specs', () => {
    expect(TITLE).toBe('Playwright WebKit on macOS (not Safari.app)');
    const report = renderReport({
      pr: '123',
      headSha: HEAD,
      macos: '15.5 (build 24F74)',
      playwright: 'Version 1.61.1',
      webkit: 'WebKit 26.0',
      rows: [{spec: 'packages/a.spec.ts', result: 'passed', tests: 3}],
    });
    const [first] = report.split('\n');
    expect(first).toContain(TITLE);
    for (const text of [
      HEAD,
      '15.5 (build 24F74)',
      'Version 1.61.1',
      'WebKit 26.0',
      '| `packages/a.spec.ts` | passed | 3 |',
    ]) {
      expect(report).toContain(text);
    }
  });
});
