// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Contract: a pull request's opt-in accessibility specs run in legs.
 *
 * The browser-specs job runs its selection on one worker, and the files'
 * recorded times assume one browser per core, so more workers on one runner
 * only stretch each file. A plan job instead splits the selection into as
 * many legs as keep each at ten minutes or less of recorded time, up to ten,
 * inside a
 * leg's fifteen minutes, after the Storybook download (a changed
 * multi-component folder resolves its components through its story index).
 * Only the legs it plans start. A plan whose longest leg is still over twelve
 * minutes fails by name before any leg starts.
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {afterAll, describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {
  LEG_BUDGET_MS,
  LEG_LIMIT_MS,
  RELEASE_LEG_LIMIT_MS,
  planLegs,
  planOverLimit,
} from './a11y-pr-contracts.mjs';
import {matrixFor} from './ci-matrix.mjs';
import {followsAFailedTry} from './lib/checkout-retries.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const jobs = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
).jobs;
const job = jobs['pr-a11y-specs'];
const plan = jobs['pr-a11y-plan'];
const step = name => job.steps.find(s => s.name === name);
const planStep = name => plan.steps.find(s => s.name === name);

/** The most browser-spec legs the plan starts for a pull request. */
function pullRequestMaxLegs() {
  return Number(
    /--count-legs \$\{\{ github\.event_name == 'workflow_dispatch' && 1 \|\| (\d+) \}\}/.exec(
      planStep("Count this run's accessibility legs").run,
    )[1],
  );
}
const scratch = [];
afterAll(() => {
  for (const dir of scratch) fs.rmSync(dir, {recursive: true, force: true});
});

// One pull request's selection: 70 spec files (478 tests), at the recorded
// times then (a file with no recorded time at the median, 17.5 s). On one
// worker in one job it ran 432 tests and the job's fifteen minutes cut it.
const SELECTION_SECONDS = [
  3.6, 4.4, 12.6, 10.7, 37.9, 17.5, 17.5, 4, 17.5, 8.8, 59.2, 20, 28.8, 17.5,
  17.5, 17.5, 17.5, 3.1, 7.5, 4, 8.2, 17.5, 10.9, 62, 17.9, 17.5, 21.8, 17.5,
  11.9, 17.5, 4.9, 3.8, 17.5, 85.1, 133.3, 22.1, 13.5, 9, 35.8, 16, 17.5, 22.5,
  15.7, 17.5, 14.4, 24.5, 3.8, 2.2, 5.8, 2.6, 1.5, 15.4, 2.3, 38.2, 4, 325.2,
  1.7, 12.3, 17.5, 17.5, 0.2, 8.5, 4, 2.5, 46.7, 3, 17.5, 17.5, 5.6, 20.9,
];
const selection = SELECTION_SECONDS.map(
  (_, i) => `packages/core/src/S${String(i).padStart(2, '0')}.a11y.spec.ts`,
);
const seconds = Object.fromEntries(
  selection.map((file, i) => [file, SELECTION_SECONDS[i]]),
);
const sumMs = files => files.reduce((t, f) => t + seconds[f] * 1000, 0);

describe('the opt-in accessibility specs split into legs', () => {
  it('splits a selection that one job cannot finish into legs that each fit ten minutes', () => {
    expect(LEG_BUDGET_MS).toBe(10 * 60 * 1000);
    // In one job, the selection's recorded time is about 26 minutes.
    expect(sumMs(selection)).toBeGreaterThan(2 * LEG_BUDGET_MS);
    const {count, shares, longestMs} = planLegs(selection, seconds, 3);
    expect(count).toBe(3);
    expect(longestMs).toBeLessThanOrEqual(LEG_BUDGET_MS);
    for (const share of shares)
      expect(sumMs(share)).toBeLessThanOrEqual(LEG_BUDGET_MS);
    // Every file runs in exactly one leg.
    expect(shares.flat().sort()).toEqual([...selection].sort());
  });

  it('keeps a small selection in one leg, and never plans more legs than the matrix has', () => {
    expect(planLegs(selection.slice(0, 5), seconds, 3).count).toBe(1);
    expect(planLegs([], seconds, 3)).toMatchObject({count: 1, shares: [[]]});
    const all = planLegs(selection, seconds, 2);
    expect(all.count).toBe(2);
    expect(all.longestMs).toBeGreaterThan(LEG_BUDGET_MS);
  });

  it('splits slowest first onto the leg with the least time, as the other leg planners do', () => {
    const ms = {a: 400, b: 300, c: 200, d: 200, e: 100};
    expect(planLegs(Object.keys(ms), ms, 2).shares).toEqual([
      ['a', 'd'],
      ['b', 'c', 'e'],
    ]);
  });
});

describe('the browser-specs job', () => {
  it('starts only the legs the plan needs, up to ten for a pull request, and one job for a release check', () => {
    expect(job.strategy.matrix.leg).toBe(
      "${{ fromJSON(needs.pr-a11y-plan.outputs.legs || '[1]') }}",
    );
    expect(planStep("Count this run's accessibility legs").run).toContain(
      "--count-legs ${{ github.event_name == 'workflow_dispatch' && 1 || 10 }}",
    );
    expect(job.strategy['fail-fast']).toBe(false);
    expect(job.needs).toContain('pr-a11y-plan');
    expect(job.if).toContain("needs.pr-a11y-plan.result == 'success'");
    expect(plan.outputs).toEqual({
      count: "${{ steps.legs.outputs.count || '0' }}",
      legs: "${{ steps.legs.outputs.legs || '[1]' }}",
      shares: "${{ steps.legs.outputs.shares || '[]' }}",
    });
    // One parenthesized suffix, so status reports read the job as pr-a11y.
    expect(job.name).toBe(
      'pr-a11y (browser specs ${{ matrix.leg }}/${{ strategy.job-total }})',
    );
  });

  it('plans the legs once after the Storybook download, and a leg runs only the share the plan gave it', () => {
    const names = plan.steps.map(s => s.name);
    const count = planStep("Count this run's accessibility legs");
    // A pull request that changes a multi-component folder resolves its
    // components through the built Storybook's story index, so the plan
    // downloads it before counting.
    const download = planStep('Download Storybook artifact');
    expect(names.indexOf(download.name)).toBeLessThan(
      names.indexOf(count.name),
    );
    expect(download.if).toBe(count.if);
    // The runner imports the shared duration split, so it is copied beside it.
    expect(count.run).toContain(
      'git show "$WORKFLOW_SHA:scripts/lib/duration-split.mjs" > "$RUNNER_TEMP/a11y/scripts/lib/duration-split.mjs"',
    );
    expect(count.run).toContain('BASE_SHA=$(git rev-parse "$WORKFLOW_SHA^1")');
    // A leg the plan gave no share stops at its first step, before any
    // checkout or install.
    expect(job.env.RUNS).toBe(
      '${{ needs.pr-a11y-plan.outputs.count >= matrix.leg }}',
    );
    expect(job.steps[0]).toMatchObject({
      name: 'Stop a leg the plan gave no share',
      if: "env.RUNS != 'true'",
    });
    // A clear step, a third checkout try and the stop after it run only
    // after a checkout try that ran and failed, so that try's condition
    // holds for them too.
    for (const later of job.steps.slice(1))
      if (!followsAFailedTry(later))
        expect(later.if, later.name).toContain("env.RUNS == 'true'");
    const legNames = job.steps.map(s => s.name);
    expect(legNames.indexOf("Write this leg's share")).toBeLessThan(
      legNames.indexOf('Install Playwright'),
    );
    expect(step("Write this leg's share").env.SHARES).toBe(
      '${{ needs.pr-a11y-plan.outputs.shares }}',
    );
    const run = step('Run browser accessibility specs');
    // The run step runs the share the plan wrote, never a selection of its
    // own.
    expect(run.run).toContain(
      'node "$runner" --share "$RUNNER_TEMP/a11y-leg-share.json" --leg ${{ matrix.leg }} --of ${{ needs.pr-a11y-plan.outputs.count }}',
    );
    // One worker per leg: the recorded times assume one browser per core.
    expect(run.env.A11Y_CONTRACT_WORKERS).toBeUndefined();
    expect(step('Upload browser accessibility evidence').with.name).toBe(
      'pr-a11y-evidence-${{ needs.build-storybook.outputs.short_hash }}-${{ matrix.leg }}',
    );
    // The join waits for the plan too, so a plan over the limit fails it.
    expect(jobs['pr-a11y'].needs).toContain('pr-a11y-plan');
  });

  // Each count lists every spec through Playwright, a few seconds apiece.
  it("writes the leg count and this leg's share for the steps after it", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-legs-'));
    scratch.push(dir);
    const count = (legs, leg, env = {}, status = 0) => {
      const output = path.join(dir, `output-${legs}-${leg}`);
      const result = spawnSync(
        process.execPath,
        [
          path.join(root, '.github/scripts/a11y-pr-contracts.mjs'),
          '--count-legs',
          String(legs),
          '--leg',
          String(leg),
          '--share-out',
          path.join(dir, `share-${legs}-${leg}.json`),
        ],
        {
          cwd: root,
          encoding: 'utf8',
          // Outside a pull request the count needs no pull request's files.
          // The spec listing runs `pnpm exec`, and pnpm checks the install
          // before it runs. In a checkout installed outside CI, the case
          // that sets GITHUB_ACTIONS makes pnpm 11 read a changed setting,
          // and the check then reinstalls the checkout while other tests
          // use it. The test turns the check off.
          env: {
            ...process.env,
            GITHUB_EVENT_NAME: 'workflow_dispatch',
            GITHUB_OUTPUT: output,
            WORKFLOW_SHA: '',
            BASE_SHA: '',
            pnpm_config_verify_deps_before_run: 'false',
            ...env,
          },
        },
      );
      expect(result.status, result.stderr).toBe(status);
      return {
        stdout: result.stdout,
        output: Object.fromEntries(
          (fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : '')
            .trim()
            .split('\n')
            .map(line => [
              line.slice(0, line.indexOf('=')),
              line.slice(line.indexOf('=') + 1),
            ]),
        ),
      };
    };
    // A leg runs only when the count reaches it.
    const third = count(3, 3);
    expect(third.output.leg).toBe('3');
    expect(['1', '2', '3']).toContain(third.output.count);
    expect(third.output.runs).toBe(String(Number(third.output.count) >= 3));
    expect(third.stdout).toMatch(/^Accessibility legs: \d for \d+ spec files/m);
    // A plan that cannot list the pull request's files takes the whole
    // selection as the only leg, so no planned file is left out; a selection
    // that one leg cannot finish fails by name instead of at the cap.
    const lost = count(
      3,
      2,
      {GITHUB_EVENT_NAME: 'pull_request', GITHUB_ACTIONS: 'true'},
      1,
    );
    expect(lost.stdout).toContain(
      '::warning title=Accessibility scope unknown::',
    );
    expect(lost.stdout).toMatch(
      /::error title=Accessibility specs over their leg's time::1 legs still leave/,
    );
    expect(lost.stdout).toMatch(/^Accessibility legs: 1 for \d+ spec files/m);
    const one = count(1, 1);
    expect(one.output).toMatchObject({
      count: '1',
      runs: 'true',
      leg: '1',
      legs: '[1]',
    });
    // One leg's share is the whole selection, each file with its reason.
    const share = JSON.parse(
      fs.readFileSync(path.join(dir, 'share-1-1.json'), 'utf8'),
    );
    expect(share.scopeKnown).toBe(true);
    expect(share.run.length).toBeGreaterThan(0);
    for (const entry of share.run)
      expect(Object.keys(entry).sort()).toEqual(['file', 'reason']);
  }, 180_000);
});

describe('a wide opt-in selection', () => {
  // One pull request's opt-in selection: 141 spec files, at the recorded
  // times then. On five legs its longest leg was 12.3 minutes, so the plan
  // failed before any leg started.
  const wide = JSON.parse(
    fs.readFileSync(
      path.join(root, '.github/scripts/fixtures/a11y-selection-11916.json'),
      'utf8',
    ),
  );

  it('gets as many legs as keep each at ten minutes or less', () => {
    expect(planLegs(wide.files, wide.seconds, 5).longestMs).toBeGreaterThan(
      LEG_LIMIT_MS,
    );
    const legs = planLegs(wide.files, wide.seconds, pullRequestMaxLegs());
    expect(legs.count).toBeGreaterThanOrEqual(6);
    // One file alone takes just over ten minutes. It runs in a leg of its own,
    // and the other legs keep to ten minutes.
    const longestFileMs = Math.max(
      ...wide.files.map(file => (wide.seconds[file] ?? 0) * 1000),
    );
    expect(longestFileMs).toBeGreaterThan(LEG_BUDGET_MS);
    expect(legs.longestMs).toBeLessThanOrEqual(longestFileMs);
    expect(legs.count).toBeLessThan(pullRequestMaxLegs());
    for (const share of legs.shares) {
      const shareMs =
        share.reduce((sum, file) => sum + (wide.seconds[file] ?? 0), 0) * 1000;
      if (!share.some(file => wide.seconds[file] * 1000 > LEG_BUDGET_MS))
        expect(shareMs).toBeLessThanOrEqual(LEG_BUDGET_MS);
    }
    expect(planOverLimit(legs, true)).toBe('');
    expect(legs.shares.flat().sort()).toEqual([...wide.files].sort());
  });

  it('adds a leg while a split by whole files leaves one over ten minutes', () => {
    // Three files of 6.5 minutes: two legs by total time, but one of them
    // would hold two files, 13 minutes.
    const files = ['a.spec.ts', 'b.spec.ts', 'c.spec.ts'];
    const seconds = {'a.spec.ts': 390, 'b.spec.ts': 390, 'c.spec.ts': 390};
    const legs = planLegs(files, seconds, pullRequestMaxLegs());
    expect(legs.count).toBe(3);
    expect(legs.longestMs).toBe(390 * 1000);
    // A file over ten minutes runs alone, and the others still fit.
    const long = {
      'long.spec.ts': 660,
      'a.spec.ts': 330,
      'b.spec.ts': 330,
      'c.spec.ts': 330,
    };
    const apart = planLegs(Object.keys(long), long, pullRequestMaxLegs());
    expect(apart.shares).toContainEqual(['long.spec.ts']);
    for (const share of apart.shares.filter(s => !s.includes('long.spec.ts')))
      expect(
        share.reduce((sum, file) => sum + long[file], 0),
      ).toBeLessThanOrEqual(600);
  });

  it('keeps a small selection at five legs or fewer', () => {
    const small = planLegs(
      wide.files.slice(0, 5),
      wide.seconds,
      pullRequestMaxLegs(),
    );
    expect(small.count).toBeLessThanOrEqual(5);
    expect(small.longestMs).toBeLessThanOrEqual(LEG_BUDGET_MS);
  });
});

describe('a plan over twelve minutes', () => {
  // One pull request's opt-in selection: 77 of its 78 spec files, at the
  // recorded times then. On three legs one leg was cut at fifteen minutes.
  const replay = JSON.parse(
    fs.readFileSync(
      path.join(root, '.github/scripts/fixtures/a11y-selection-11205.json'),
      'utf8',
    ),
  );

  it('fails by name on three legs, and fits on five', () => {
    expect(LEG_LIMIT_MS).toBe(12 * 60 * 1000);
    const three = planLegs(replay.files, replay.seconds, 3);
    expect(three.longestMs).toBeGreaterThan(LEG_LIMIT_MS);
    expect(planOverLimit(three, true)).toMatch(
      /^::error title=Accessibility specs over their leg's time::3 legs still leave \d+\.\d min .*more than the 12 minutes a leg's 15-minute job/,
    );
    const five = planLegs(replay.files, replay.seconds, 5);
    expect(five.count).toBe(5);
    expect(five.longestMs).toBeLessThanOrEqual(LEG_LIMIT_MS);
    expect(planOverLimit(five, true)).toBe('');
    expect(five.shares.flat().sort()).toEqual([...replay.files].sort());
  });

  it("fails a release check by name only past its own job's time", () => {
    // The release check's one leg has a 360-minute job.
    expect(RELEASE_LEG_LIMIT_MS).toBe(345 * 60 * 1000);
    const one = planLegs(replay.files, replay.seconds, 1);
    expect(one.longestMs).toBeGreaterThan(LEG_LIMIT_MS);
    expect(planOverLimit(one, false)).toBe('');
    expect(
      planOverLimit({count: 1, longestMs: RELEASE_LEG_LIMIT_MS + 60000}, false),
    ).toMatch(/more than the 345 minutes the release check's 360-minute job/);
  });
});
