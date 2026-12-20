// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Every CI and Main run waits for room under CI's ceiling before its
 *   jobs start (.github/actions/ci-admission, spec:AST-030 FR16, DEC-16).
 * @input The action, the CI and Main workflows, and a stubbed GitHub API
 * @output Where each run waits, that waiting can never skip or fail a required
 *   check, each run's `peak` against the jobs it can hold, and when a run
 *   starts, yields to `main`, or gives up waiting
 * @position Node contracts for the run-level ceiling; heavy-caps-action.test.mjs
 *   keeps the per-author limits
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';

import {afterEach, describe, expect, it, vi} from 'vitest';
import yaml from 'yaml';
import {matrixFor} from './ci-matrix.mjs';
import {PR_CI_GATE, ungated} from './ci-pr-gate.mjs';
import {
  MAX_NODE_LEGS,
  nodeLegFiles,
  planNodeLegs,
  readDurations,
  stepOutputs,
} from '../../scripts/vitest-node-legs.mjs';
import {withoutCheckoutRetries} from './lib/checkout-retries.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const read = file => yaml.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const action = read('.github/actions/ci-admission/action.yml');
const ci = read('.github/workflows/ci.yml');
const main = read('.github/workflows/deploy.yml');
const script = action.runs.steps[0].with.script;
// The count each look runs, shared with the tools that grant CI capacity.
const COUNT_MODULE = path.join(root, '.github/actions/ci-admission/count.mjs');
const counter = fs.readFileSync(COUNT_MODULE, 'utf8');
// Loaded once: under fake timers a fresh import inside the script would
// resolve after the timers have run.
// The release-critical label check, run for real against a stub GitHub.
const RUN_LABELS_MODULE = path.join(root, '.github/scripts/run-labels.cjs');
const preloaded = {
  'node:url': await import('node:url'),
  count: await import(COUNT_MODULE),
  runLabels: await import(RUN_LABELS_MODULE),
};
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const STEP = 'Wait for room under the CI ceiling';
const {
  AT_ONCE_STEP,
  SWIZZLE_STEP,
  WIDE_STEP,
  WIDEN_STEP,
  legWidth,
  liveJobs,
  swizzleOf,
  widenOf,
} = preloaded.count;
// The step each leg of a matrix with `max-parallel` runs first.
const AT_ONCE_MARKER = 'Run at most ${{ strategy.max-parallel }} legs at once';
// Room's step that names the jobs its run adds at full width.
const WIDEN_MARKER =
  'Hold ${{ steps.node-legs.outputs.widen }} more jobs at full width';
// The Node leg plan room makes, from the record and files at this commit.
const nodePlan = planNodeLegs(nodeLegFiles(), readDurations());
const CEILING = Number(/const CI_CEILING = (\d+);/.exec(counter)[1]);
// The ceiling the incident replays below were recorded and calibrated at
// (the 11/01 ceiling). Each replay's load just fits or just misses it, so the
// action script runs those replays against it; the tests that name
// `ceiling: CEILING` run against the shipped ceiling.
const REPLAY_CEILING = 90;
const needsOf = job => [job.needs ?? []].flat();
const stepOf = job => job.steps.find(step => step.name === STEP);
/** The daily full WebKit run's peak: its WebKit legs (webkit-daily.yml). */
const DAILY_WEBKIT_PEAK = 10;
const estimateOf = workflow =>
  new RegExp(`'\\.github/workflows/${workflow}': [^\\n]*`).exec(counter)[0];

/** Legs a job runs for an event: its matrix size, or one. */
function legs(job, event = 'workflow_dispatch') {
  const matrix = job.strategy?.matrix;
  if (matrix == null) return 1;
  return Object.values(matrix)
    .map(value => matrixFor(value, event))
    .reduce((product, list) => product * list.length, 1);
}

/** The most browser-spec legs pr-a11y-plan plans for a pull request. */
function planLegsMax() {
  const run = ci.jobs['pr-a11y-plan'].steps.find(
    step => step.id === 'legs',
  ).run;
  return Number(
    /--count-legs \$\{\{ github\.event_name == 'workflow_dispatch' && 1 \|\| (\d+) \}\}/.exec(
      run,
    )[1],
  );
}

describe('where runs wait', () => {
  const admission = ci.jobs.admission;
  const wait = stepOf(admission);

  it('waits in two jobs: room for the Storybook build, then the rest of the run', () => {
    const room = ci.jobs.room;
    expect(Object.keys(ci.jobs).slice(0, 2)).toEqual(['room', 'admission']);
    for (const job of [room, admission]) {
      // Neither waits on slim: a dispatch's wait can outlast a slim job's
      // fifteen-minute cap, and a pull request's would queue behind other
      // workflows' slim jobs. A release merge-back takes the release pool.
      expect(job['runs-on']).toBe(
        "${{ (github.event.pull_request.head.repo.full_name == github.repository && startsWith(github.head_ref, 'chore/merge-v') && endsWith(github.head_ref, '-to-main')) && '4-core-ubuntu' || 'ubuntu-latest' }}",
      );
      expect(stepOf(job).uses).toBe(
        './.ci-admission/.github/actions/ci-admission',
      );
    }
    expect(stepOf(room).with.phase).toBe('room');
    expect(stepOf(room).id).toBe('room');
    expect(wait.with.phase).toBe(
      "${{ needs.room.outputs.attempt == github.run_attempt && 'rest' || 'whole' }}",
    );
    expect(needsOf(admission)).toEqual(['room']);
    // Room reads the pull request's head (superseded-runs.test.mjs).
    expect(room.permissions).toEqual({
      actions: 'read',
      contents: 'read',
      'pull-requests': 'read',
    });
    // The rest of the wait carries on from where room left off.
    for (const key of ['fits', 'started', 'looks', 'next'])
      expect(wait.with[key]).toBe(`\${{ needs.room.outputs.${key} }}`);
    for (const key of ['fits', 'full', 'started', 'looks', 'next'])
      expect(room.outputs[key]).toBe(`\${{ steps.room.outputs.${key} }}`);
    // Every job but the Storybook build reaches admission, directly or through
    // the jobs it needs, never only through the build.
    // heavy-ci, which reads the scope and the heavy-suite caps (spec:AST-030
    // FR16), is one slim job beside admission that the build needs. superseded-runs, one
    // slim job, starts with the run so that a waiting run still cancels its
    // older heads' runs (superseded-runs.test.mjs); `peak` counts it (below).
    const BESIDE = 'build-storybook';
    const DEFERRAL = 'heavy-ci';
    const SWEEP = 'superseded-runs';
    expect(needsOf(ci.jobs[BESIDE])).toEqual(['room', DEFERRAL]);
    expect(needsOf(ci.jobs[DEFERRAL])).toEqual(['room']);
    const reaches = id =>
      needsOf(ci.jobs[id]).some(
        need =>
          need === 'admission' ||
          (need !== BESIDE && need !== DEFERRAL && reaches(need)),
      );
    for (const id of Object.keys(ci.jobs)) {
      if (
        !['room', 'admission', 'ci-full', BESIDE, DEFERRAL, SWEEP].includes(id)
      )
        expect(reaches(id), id).toBe(true);
    }
  });

  it('stops a pull-request run that CI is full for, with the reason, and builds nothing', () => {
    const job = ci.jobs['ci-full'];
    // Either wait can find CI full: room, with ten runs waiting, or the rest
    // of the run at its longest wait.
    expect(needsOf(job)).toEqual(['room', 'admission']);
    expect(ungated(job.if)).toBe(
      "github.event_name == 'pull_request' && !cancelled() && (needs.room.outputs.full == 'true' || needs.admission.outputs.full == 'true')",
    );
    expect(admission.outputs.full).toBe('${{ steps.rest.outputs.full }}');
    expect(job.permissions).toEqual({actions: 'write'});
    const [stop] = job.steps;
    expect(stop['continue-on-error']).toBeUndefined();
    expect(stop.run).toContain('CI is full: re-run all jobs or push later.');
    // It cancels the run when its token can, and fails either way.
    expect(stop.run).toContain('gh run cancel "$GITHUB_RUN_ID"');
    expect(stop.run.trim().split('\n').at(-1)).toBe('exit 1');
    // It reads who applied a release-critical label.
    expect(admission.permissions).toEqual({
      actions: 'read',
      contents: 'read',
      'pull-requests': 'read',
    });
    expect(String(ci.jobs['build-storybook'].if)).toContain(
      "needs.room.outputs.full != 'true'",
    );
  });

  it("holds a fork's run that CI is full for, which cannot cancel itself, in every required context", () => {
    const ROOM_FULL = "needs.room.outputs.full == 'true'";
    const EITHER_FULL = `${ROOM_FULL} || needs.admission.outputs.full == 'true'`;
    const isStop = (step, condition = ROOM_FULL) =>
      step.name === 'Stop when CI is full' &&
      step.if === condition &&
      step.run.includes('CI is full: re-run all jobs or push later.') &&
      step.run.trim().endsWith('exit 1') &&
      step['continue-on-error'] === undefined;
    // Admission fails first, so every job behind it without its own status
    // rule skips; at its longest wait it fails after the wait.
    expect(isStop(admission.steps[0])).toBe(true);
    const last = admission.steps.at(-1);
    expect(last.name).toBe('Stop when CI is full at the longest wait');
    expect(last.if).toBe("steps.rest.outputs.full == 'true'");
    expect(last.run).toContain('CI is full: re-run all jobs or push later.');
    expect(last.run.trim().endsWith('exit 1')).toBe(true);
    // The required contexts run before any work, whichever wait found CI
    // full, and report under their waiting name: the required check stays
    // expected, never failed and never passed.
    for (const id of ['build', 'test', 'docsite-test']) {
      const job = ci.jobs[id];
      expect(needsOf(job), id).toEqual(
        expect.arrayContaining(['room', 'admission']),
      );
      expect(String(job.name), id).toContain(
        `(${EITHER_FULL}) && '${id} (CI is full)'`,
      );
      expect(String(job.env.WITHHELD), id).toContain(
        `(${EITHER_FULL}) && 'CI is full: re-run all jobs or push later.`,
      );
      expect(job.steps[0].name, id).toBe(
        'Say why this run does not report the check',
      );
      expect(
        job.steps.some(step => step.name === 'Stop when CI is full'),
        id,
      ).toBe(false);
    }
    // build runs although the Storybook build it reads skipped.
    expect(String(ci.jobs.build.if)).toContain(
      "needs.room.outputs.full == 'true'",
    );
    // Every job that would still run behind a failed admission builds
    // nothing. It is every job with a status function that reaches admission
    // or the Storybook build, unless it stops with the reason (the required
    // contexts, ci-full), runs only after admission or the label lookup
    // succeeded, never runs on a pull request, or does no work without a job
    // behind admission.
    const reaches = (id, target, seen = new Set()) =>
      needsOf(ci.jobs[id]).some(
        need =>
          need === target ||
          (!seen.has(need) && (seen.add(need), reaches(need, target, seen))),
      );
    const FULL_GUARD = "needs.admission.outputs.full != 'true'";
    const ADMITTED =
      /needs\.(admission|run-labels)\.result == 'success'|needs\.run-labels\.outputs\./;
    const DISPATCH_ONLY =
      /^(always\(\) && )?\(?github\.event_name == 'workflow_dispatch' && inputs\.operation == '(release-check|webkit-weekly|webkit-interaction)'/;
    // Its every step after the runner pick reads native-swift-runner's
    // `applies`, empty when that job skipped behind admission.
    const NO_WORK_ALONE = [
      'test-native-swift',
      'test-react-native',
      'test-react-native-ios',
      'test-react-native-android',
    ];
    expect(ADMITTED.test(String(ci.jobs['run-labels'].if))).toBe(true);
    expect(String(ci.jobs['run-labels'].if)).toContain(
      "needs.admission.result == 'success'",
    );
    const guarded = [];
    for (const [id, job] of Object.entries(ci.jobs)) {
      const condition = String(job.if ?? '');
      if (!/\b(always|cancelled)\(\)/.test(condition)) continue;
      if (!reaches(id, 'admission') && !reaches(id, 'build-storybook'))
        continue;
      if (['build', 'test', 'docsite-test', 'ci-full'].includes(id)) continue;
      if (
        ADMITTED.test(condition) ||
        DISPATCH_ONLY.test(ungated(condition).trim())
      )
        continue;
      if (NO_WORK_ALONE.includes(id)) continue;
      // Runs only after a job that stops behind a full admission succeeded.
      if (
        needsOf(job).some(
          need =>
            condition.includes(`needs.${need}.result == 'success'`) &&
            String(ci.jobs[need]?.if ?? '').includes(FULL_GUARD),
        )
      )
        continue;
      expect(needsOf(job), id).toContain('admission');
      expect(condition, id).toContain(FULL_GUARD);
      guarded.push(id);
    }
    expect(guarded.sort()).toEqual([
      'a11y-dependent-audits-plan',
      'docsite-build',
      'interaction-legs',
      'pr-a11y-dependent-audits',
      'pr-component-a11y-contracts',
      'pr-firefox-hover',
      'pr-interaction',
      'pr-interaction-webkit',
      'pr-touched-components',
      'pr-visual',
      'release-specs',
      'release-specs-changed',
      'release-specs-plan',
      'typecheck',
    ]);
  });

  it('makes a re-run of the failed jobs wait again after a stop for no room', () => {
    const room = ci.jobs.room;
    // A stop for no room fails room itself, so a re-run of the failed jobs
    // repeats room's look instead of reusing its earlier result.
    const stop = room.steps.at(-1);
    expect(stop.name).toBe('Stop when CI is full');
    expect(stop.if).toBe("steps.room.outputs.full == 'true'");
    expect(stop.run).toContain('CI is full: re-run all jobs or push later.');
    expect(stop.run.trim().endsWith('exit 1')).toBe(true);
    // A re-run of admission alone carries on no earlier attempt's clock: it
    // waits for the whole run from its own start.
    expect(room.outputs.attempt).toBe('${{ github.run_attempt }}');
    expect(wait.with.phase).toBe(
      "${{ needs.room.outputs.attempt == github.run_attempt && 'rest' || 'whole' }}",
    );
  });

  it('skips only with every other job, and never fails, so every job and required check decides as before', () => {
    // The pull-request gate every job carries: a draft or an unlabelled fork
    // runs no CI (FR17). Every other event is admitted.
    expect(ci.jobs.room.if).toBe(PR_CI_GATE);
    expect(admission.if).toBe(PR_CI_GATE);
    expect(needsOf(ci.jobs.room)).toEqual([]);
    // Whatever a wait does, a lookup error or its own time limit, its job
    // succeeds, and it finishes before the job's own limit. Only a run CI is
    // full for stops (above).
    expect(stepOf(ci.jobs.room)['continue-on-error']).toBe(true);
    expect(wait['continue-on-error']).toBe(true);
    const limit = (value, event) => {
      const split = /&& (\d+) \|\| (\d+)/.exec(String(value));
      return split
        ? Number(split[event === 'workflow_dispatch' ? 1 : 2])
        : Number(value);
    };
    for (const job of [ci.jobs.room, admission]) {
      const step = stepOf(job);
      expect(step.with).toMatchObject({
        peak: wait.with.peak,
        main: wait.with.main,
        'max-wait-minutes': wait.with['max-wait-minutes'],
        'max-looks': wait.with['max-looks'],
        'label-legs': wait.with['label-legs'],
      });
      for (const event of ['workflow_dispatch', 'pull_request']) {
        // The wait ends before the step's limit, and the step's before the job's.
        expect(limit(step.with['max-wait-minutes'], event)).toBeLessThan(
          limit(step['timeout-minutes'], event),
        );
        expect(limit(step['timeout-minutes'], event)).toBeLessThan(
          limit(job['timeout-minutes'], event),
        );
      }
    }
    // A pull request's admission stays inside the fifteen-minute job budget.
    expect(
      limit(admission['timeout-minutes'], 'pull_request'),
    ).toBeLessThanOrEqual(15);
    // A main or release check waits until room, up to two hours, inside its
    // job's own limit; a pull request at most twelve minutes.
    expect(limit(wait.with['max-wait-minutes'], 'workflow_dispatch')).toBe(120);
    expect(limit(wait.with['max-wait-minutes'], 'pull_request')).toBe(12);
    // A pull request looks twice; the rare main run about every four minutes.
    expect(limit(wait.with['max-looks'], 'pull_request')).toBe(2);
    expect(limit(wait.with['max-looks'], 'workflow_dispatch')).toBe(30);
    expect(
      withoutCheckoutRetries(admission.steps).filter(step => step !== wait),
    ).toEqual([
      expect.objectContaining({name: 'Stop when CI is full'}),
      expect.objectContaining({uses: 'actions/checkout@v7'}),
      expect.objectContaining({name: WIDE_STEP}),
      expect.objectContaining({
        name: 'Stop when CI is full at the longest wait',
      }),
    ]);
    // Room's only other steps: its checkout, its head check and stop for a
    // superseded head (superseded-runs.test.mjs), the Node leg plan and the
    // swizzle leg plan, which never fail the job, and their names for other
    // runs' count (below), and its stop when it found no room (above).
    expect(
      withoutCheckoutRetries(ci.jobs.room.steps).filter(
        step => step.name !== STEP,
      ),
    ).toEqual([
      expect.objectContaining({uses: 'actions/checkout@v7'}),
      expect.objectContaining({name: "Check the pull request's head"}),
      expect.objectContaining({name: 'Stop for a superseded head'}),
      expect.objectContaining({
        name: 'Plan the Node legs',
        'continue-on-error': true,
      }),
      expect.objectContaining({name: WIDEN_MARKER}),
      expect.objectContaining({
        name: 'Plan the swizzle legs',
        'continue-on-error': true,
      }),
      expect.objectContaining({
        name: expect.stringMatching(/ more jobs for the swizzle proof$/),
      }),
      expect.objectContaining({name: 'Stop when CI is full'}),
    ]);
  });

  it('leaves every required context reporting on drafts, forks and spec-only pull requests', () => {
    // build, test and docsite-test, and the build-storybook and typecheck
    // results build reads, each state a status rule and never read admission's
    // result, so admission can change none of their verdicts short of a
    // cancelled run. Admission itself returns at once for a draft or an
    // unlabelled fork (below), and admits every other pull request, a
    // spec-only change included, like any run.
    for (const id of [
      'build',
      'test',
      'docsite-test',
      'build-storybook',
      'typecheck',
    ]) {
      const condition = String(ci.jobs[id].if);
      expect(condition, id).toMatch(/\b(always|cancelled)\(\)/);
      // Only whether CI was full for the run, never admission's result.
      expect(
        condition.replaceAll("needs.admission.outputs.full != 'true'", ''),
        id,
      ).not.toContain('needs.admission');
    }
    // lint and review-required are written by workflows admission does not touch.
    for (const file of ['lint.yml', 'review-signal.yml', 'review-clear.yml']) {
      expect(
        fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8'),
      ).not.toContain('ci-admission');
    }
  });

  it("admits Main's unit run in main-commit, which every other job needs", () => {
    const job = main.jobs['main-commit'];
    const step = stepOf(job);
    expect(step.uses).toBe('./.ci-admission/.github/actions/ci-admission');
    expect(step.with.main).toBe(true);
    // It waits until room, up to two hours, on a standard runner: a slim job
    // stops at fifteen minutes, which cancelled the whole run.
    expect(step.with['max-wait-minutes']).toBe(120);
    expect(step.with['max-looks']).toBe(30);
    expect(job['runs-on']).toBe('ubuntu-latest');
    expect(step['timeout-minutes']).toBeGreaterThan(120);
    expect(job['timeout-minutes']).toBeGreaterThan(step['timeout-minutes']);
    expect(step['continue-on-error']).toBe(true);
    expect(job.permissions.actions).toBe('read');
    // Directly, or through the lanes it joins.
    const reaches = id =>
      needsOf(main.jobs[id]).some(
        need => need === 'main-commit' || reaches(need),
      );
    for (const id of Object.keys(main.jobs)) {
      if (id !== 'main-commit') expect(reaches(id), id).toBe(true);
    }
  });
});

describe('slim runners', () => {
  // GitHub stops a job on an `ubuntu-slim` runner at fifteen minutes, and the
  // run is cancelled. So no job that can land on one may plan to run longer.
  const SLIM_CAP_MINUTES = 15;
  const {labelsOf} = require('./lib/runner-labels.cjs');
  const TERNARY =
    /^\$\{\{\s*(.+?)\s*&&\s*'?([\w.-]+)'?\s*\|\|\s*'?([\w.-]+)'?\s*\}\}$/;
  /** A job's value on its slim branch: `cond && a || b`, as `runs-on` picks slim. */
  const onSlim = (job, value) => {
    if (value == null) return null;
    const runner = TERNARY.exec(String(job['runs-on']));
    const split = TERNARY.exec(String(value));
    if (!split) return Number(value);
    if (!runner || runner[1] !== split[1])
      throw new Error(`cannot tell which branch of ${value} runs on slim`);
    return Number(runner[2] === 'ubuntu-slim' ? split[2] : split[3]);
  };

  it('no job that can run on a slim runner plans past its fifteen-minute cap', () => {
    const files = fs
      .readdirSync(path.join(root, '.github/workflows'))
      .filter(file => file.endsWith('.yml'));
    let slimJobs = 0;
    for (const file of files) {
      const workflow = read(`.github/workflows/${file}`);
      for (const [id, job] of Object.entries(workflow.jobs ?? {})) {
        if (!labelsOf(job).includes('ubuntu-slim')) continue;
        slimJobs += 1;
        const timeout = onSlim(job, job['timeout-minutes']);
        if (timeout != null)
          expect(timeout, `${file} ${id}`).toBeLessThanOrEqual(
            SLIM_CAP_MINUTES,
          );
        // An admission wait, set or by default, must end before the cap
        // whether or not the job sets its own limit.
        for (const step of job.steps ?? []) {
          if (step.name !== STEP) continue;
          expect(
            onSlim(job, step.with?.['max-wait-minutes'] ?? 15),
            `${file} ${id} admission wait`,
          ).toBeLessThan(SLIM_CAP_MINUTES);
        }
      }
    }
    expect(slimJobs).toBeGreaterThan(0);
  });

  it("reads a slim job's own limit from the branch its runner takes", () => {
    const dispatchOnStandard = {
      'runs-on':
        "${{ github.event_name == 'workflow_dispatch' && 'ubuntu-latest' || 'ubuntu-slim' }}",
      'timeout-minutes':
        "${{ github.event_name == 'workflow_dispatch' && 130 || 15 }}",
    };
    expect(
      onSlim(dispatchOnStandard, dispatchOnStandard['timeout-minutes']),
    ).toBe(15);
    const slimWhenOutOfScope = {
      'runs-on':
        "${{ needs.runner.outputs.applies == 'true' && 'macos-15' || 'ubuntu-slim' }}",
      'timeout-minutes':
        "${{ needs.runner.outputs.applies == 'true' && 30 || 15 }}",
    };
    expect(
      onSlim(slimWhenOutOfScope, slimWhenOutOfScope['timeout-minutes']),
    ).toBe(15);
    // The merge base's Main shape: slim, no job limit, the default wait.
    const oldMainCommit = {
      'runs-on': 'ubuntu-slim',
      steps: [{name: STEP, with: {main: true}}],
    };
    expect(
      onSlim(
        oldMainCommit,
        oldMainCommit.steps[0].with['max-wait-minutes'] ?? 15,
      ),
    ).toBe(15);
  });
});

describe('peaks', () => {
  it('gives a release-check a peak that covers every job it can hold at once', () => {
    // A release-check runs the jobs its join needs. A job every leg needs
    // has finished before the legs start, and each join needs legs that have
    // finished, so the most held at once is every leg plus the other first
    // jobs.
    const closure = new Set();
    const visit = name => {
      for (const need of needsOf(ci.jobs[name])) {
        // heavy-ci applies the heavy-suite caps and skips for a
        // release-check (spec:AST-030 FR16).
        if (
          ['maintenance-request', 'room', 'admission', 'heavy-ci'].includes(
            need,
          ) ||
          closure.has(need)
        )
          continue;
        closure.add(need);
        visit(need);
      }
    };
    visit('release-check');
    const inner = name =>
      needsOf(ci.jobs[name]).filter(need => closure.has(need));
    const first = [...closure].filter(name => inner(name).length === 0);
    const wave = [...closure].filter(
      name =>
        inner(name).length > 0 &&
        inner(name).every(need => first.includes(need)),
    );
    const before = first.filter(name =>
      wave.every(job => inner(job).includes(name)),
    );
    expect(before).toContain('build-storybook');
    const held = [...wave, ...first.filter(name => !before.includes(name))]
      .map(name => legs(ci.jobs[name]))
      .reduce((sum, count) => sum + count, 0);
    // Every dispatch but the daily full WebKit run takes this peak.
    const peak = Number(
      /\|\| (\d+)\) \|\|/.exec(stepOf(ci.jobs.admission).with.peak)[1],
    );
    expect(peak).toBeGreaterThanOrEqual(held);
    expect(peak).toBeLessThanOrEqual(CEILING);
    // Other runs count a running release-check at the same peak.
    expect(estimateOf('ci.yml')).toContain(
      `'workflow_dispatch' ? (isDailyWebKit(run) ? ${DAILY_WEBKIT_PEAK} : ${peak}) :`,
    );
  });

  it('gives the daily full WebKit run a peak that covers its WebKit legs, the most it holds at once', () => {
    // The daily run starts the Storybook build, the legs' plan and its main
    // guard, which all end before the legs start, then the WebKit legs, then
    // its result after them (ci-webkit-weekly.test.mjs lists those jobs).
    const webkit = ci.jobs['pr-interaction-webkit'];
    for (const before of [
      'build-storybook',
      'interaction-legs',
      'webkit-weekly-request',
    ])
      expect(needsOf(webkit)).toContain(before);
    expect(needsOf(ci.jobs['webkit-interaction-verdict'])).toContain(
      'pr-interaction-webkit',
    );
    expect(DAILY_WEBKIT_PEAK).toBeGreaterThanOrEqual(legs(webkit));
    expect(estimateOf('ci.yml')).toContain(
      `isDailyWebKit(run) ? ${DAILY_WEBKIT_PEAK} :`,
    );
  });

  it('admits a dispatch with its own peak and priority: the daily full WebKit run yields', () => {
    const decide = (value, inputs) =>
      Function(
        'github',
        'inputs',
        `return (${String(value).replace(/^\$\{\{\s*|\s*\}\}$/g, '')});`,
      )({event_name: 'workflow_dispatch'}, inputs);
    for (const job of [ci.jobs.room, ci.jobs.admission]) {
      const {peak, main} = stepOf(job).with;
      expect(decide(peak, {operation: 'webkit-interaction'})).toBe(
        DAILY_WEBKIT_PEAK,
      );
      expect(decide(main, {operation: 'webkit-interaction'})).toBe(false);
      for (const operation of [
        'release-check',
        'capture',
        'interaction-full',
        'webkit-weekly',
      ]) {
        expect(decide(peak, {operation})).toBe(48);
        expect(decide(main, {operation})).toBe(true);
      }
    }
  });

  it("gives Main's unit run a peak that covers all its jobs, and a push one for its fast checks", () => {
    const [, push, unit] = /&& (\d+) \|\| (\d+)/
      .exec(stepOf(main.jobs['main-commit']).with.peak)
      .map(Number);
    const held = names =>
      names
        .map(name => legs(main.jobs[name]))
        .reduce((sum, count) => sum + count, 0);
    // A dispatched unit run holds every job beside main-commit and the join.
    expect(unit).toBeGreaterThanOrEqual(
      held(
        Object.keys(main.jobs).filter(
          name => name !== 'main-commit' && name !== 'test',
        ),
      ),
    );
    // A push skips the unit legs (spec:AST-030 FR21).
    const fast = Object.keys(main.jobs).filter(
      name => main.jobs[name].if !== "github.event_name != 'push'",
    );
    expect(push).toBeGreaterThanOrEqual(fast.length);
    expect(push).toBeLessThan(unit);
    expect(estimateOf('deploy.yml')).toContain(
      `run => (run.event === 'push' ? ${push} : ${unit}),`,
    );
  });

  it('gives a pull request a peak that covers every job it starts at once, its widening legs at the width admission picks', () => {
    // A widening matrix runs `tight` legs at once when the run fits only at
    // `peak`, and `full` legs when it also fits with each matrix's extra legs
    // (`leg-widths`). Its `max-parallel` reads admission's choice, so the
    // legs it starts are the legs admission counted.
    // One Node leg count sets the widths both waits read: room's plan, which
    // also sets test-node's matrix (vitest-node-legs.test.mjs).
    const room = ci.jobs.room;
    const planStep = room.steps.find(step => step.id === 'node-legs');
    expect(stepOf(room).with['leg-widths']).toBe(
      "${{ github.event_name == 'workflow_dispatch' && '{}' || steps.node-legs.outputs.leg-widths }}",
    );
    expect(room.outputs['leg-widths']).toBe(
      '${{ steps.node-legs.outputs.leg-widths }}',
    );
    // A dispatch runs neither matrix, so it widens nothing.
    expect(stepOf(ci.jobs.admission).with['leg-widths']).toBe(
      "${{ github.event_name == 'workflow_dispatch' && '{}' || needs.room.outputs.leg-widths }}",
    );
    // Room plans the Node legs alone (no other widening matrix).
    const other = JSON.parse(
      /--other-widths '([^']*)'/.exec(planStep.run)?.[1] ?? '{}',
    );
    const outputs = stepOutputs(nodePlan, other);
    const widths = JSON.parse(outputs['leg-widths']);
    // The swizzle proof's legs run only with their label (label-legs).
    expect(Object.keys(widths).sort()).toEqual(['test-node']);
    expect(widths['test-node'].full).toBe(nodePlan.legs);
    expect(ci.jobs['test-node'].strategy.matrix.shard).toBe(
      `\${{ fromJSON(needs.room.outputs.node-shards || '${JSON.stringify(Array.from({length: MAX_NODE_LEGS}, (_, i) => i + 1)).replaceAll(',', ', ')}') }}`,
    );
    expect(room.outputs['node-shards']).toBe(
      '${{ steps.node-legs.outputs.shards }}',
    );
    expect(needsOf(ci.jobs['test-node'])).toContain('room');
    // The legs each matrix starts at full width: test-node its plan's
    // count, never more than its widest matrix.
    const fullLegs = id =>
      id === 'test-node' ? nodePlan.legs : legs(ci.jobs[id], 'pull_request');
    expect(nodePlan.legs).toBeLessThanOrEqual(
      legs(ci.jobs['test-node'], 'pull_request'),
    );
    for (const [id, width] of Object.entries(widths)) {
      expect(ci.jobs[id].strategy['max-parallel'], id).toBe(
        `\${{ fromJSON(needs.admission.outputs.widths)['${id}'] }}`,
      );
      expect(needsOf(ci.jobs[id]), id).toContain('admission');
      expect(fullLegs(id), id).toBe(width.full);
      expect(width.tight, id).toBeGreaterThanOrEqual(1);
      expect(width.tight, id).toBeLessThan(width.full);
    }
    expect(ci.jobs.admission.outputs.widths).toBe(
      '${{ steps.rest.outputs.widths }}',
    );
    expect(stepOf(ci.jobs.admission).with.wide).toBe(
      '${{ needs.room.outputs.wide }}',
    );
    expect(ci.jobs.room.outputs.wide).toBe('${{ steps.room.outputs.wide }}');
    // The jobs that need only the waits (and heavy-ci, which applies the
    // heavy-suite caps; spec:AST-030 FR16) start together the
    // moment admission ends; the Storybook build may still be running then.
    const waits = ['room', 'admission', 'heavy-ci'];
    const first = Object.keys(ci.jobs).filter(
      name =>
        !waits.includes(name) &&
        name !== 'ci-full' &&
        !(name in widths) &&
        needsOf(ci.jobs[name]).every(need => waits.includes(need)),
    );
    const onPullRequest = first.filter(name => {
      const condition = String(ci.jobs[name].if ?? '');
      return !/^(\$\{\{\s*)?(always\(\) && )?github\.event_name == 'workflow_dispatch'/.test(
        condition,
      );
    });
    // The superseded-runs sweep needs no job: it starts before the waits and
    // counts here with the first jobs.
    expect(onPullRequest).toContain('superseded-runs');
    const others = onPullRequest
      .map(name => legs(ci.jobs[name], 'pull_request'))
      .reduce((sum, count) => sum + count, 0);
    // The widening matrix counts with the first jobs: test-node needs only
    // the waits and build-core, one short job, so counting its legs from the
    // start covers it.
    const startedAt = mode =>
      Object.values(widths).reduce((sum, width) => sum + width[mode], others);
    const widen = Object.values(widths).reduce(
      (sum, width) => sum + width.full - width.tight,
      0,
    );
    const peak = Number(
      /\|\| (\d+) \}\}$/.exec(stepOf(ci.jobs.admission).with.peak)[1],
    );
    expect(peak).toBeGreaterThanOrEqual(startedAt('tight'));
    // At full width admission reserves `peak + widen`: exactly the legs the
    // matrices add, never fewer.
    expect(startedAt('full') - startedAt('tight')).toBe(widen);
    expect(peak + widen).toBeGreaterThanOrEqual(startedAt('full'));
    // Another run counts a just-admitted pull-request run at the width its
    // admission picked, read from the step it runs only at full width, and at
    // full width while that is unknown; at full width it adds the jobs room
    // planned, read from the name of room's step.
    expect(estimateOf('ci.yml')).toContain(
      `(legWidth(jobs) === 'tight' ? ${peak} : ${peak} + widenOf(jobs)) + swizzleOf(jobs)),`,
    );
    expect(Number(outputs.widen)).toBe(widen);
    const named = WIDEN_MARKER.replace(
      '${{ steps.node-legs.outputs.widen }}',
      outputs.widen,
    );
    expect(WIDEN_STEP.test(named)).toBe(true);
    expect(widenOf([{steps: [{name: named}]}])).toBe(widen);
    expect(room.steps.find(step => step.name === WIDEN_MARKER).if).toBe(
      "steps.node-legs.outputs.widen != ''",
    );
    const marker = ci.jobs.admission.steps.find(
      step => step.name === WIDE_STEP,
    );
    expect(marker.if).toBe("steps.rest.outputs.wide == 'true'");
  });

  it("counts an unlabelled pull request's swizzle legs, read from the name of room's step", () => {
    const room = ci.jobs.room;
    const hold = room.steps.find(step =>
      step.name?.endsWith('more jobs for the swizzle proof'),
    );
    const named = hold.name.replace(/\$\{\{[^}]*\}\}/, '8');
    expect(SWIZZLE_STEP.test(named)).toBe(true);
    expect(swizzleOf([{steps: [{name: named}]}])).toBe(8);
    expect(
      swizzleOf([{steps: [{name: 'Hold 3 more jobs at full width'}]}]),
    ).toBe(0);
    // A run with no swizzle legs runs no such step and counts none.
    expect(swizzleOf([{steps: []}])).toBe(0);
  });

  it('adds the jobs each opt-in label brings to a pull request', () => {
    const pull = job => legs(ci.jobs[job], 'pull_request');
    expect(JSON.parse(stepOf(ci.jobs.admission).with['label-legs'])).toEqual({
      'ci:run-visual': pull('visual-scout') + pull('pr-visual'),
      'ci:run-rtl':
        pull('pr-rtl-shard') + pull('pr-rtl-merge') + pull('pr-rtl'),
      // The plan starts at most its pull-request leg count of browser-spec
      // legs.
      'ci:run-a11y':
        pull('pr-a11y-guards') +
        pull('pr-a11y-plan') +
        planLegsMax() +
        pull('pr-a11y'),
      // Every swizzle-proof leg at once: the matrix holds none back.
      'ci:run-swizzle': pull('swizzle-proof'),
    });
    expect(ci.jobs['swizzle-proof'].strategy['max-parallel']).toBeUndefined();
  });
});

describe('matrix legs held back', () => {
  it('names its max-parallel in the first step of every leg of each matrix that has one', () => {
    const limited = Object.entries(ci.jobs).filter(
      ([, job]) => job.strategy?.['max-parallel'] != null,
    );
    expect(limited.map(([id]) => id).sort()).toEqual(
      expect.arrayContaining(['test-node', 'test-ui']),
    );
    for (const [id, job] of limited) {
      const [first] = job.steps;
      expect(first.name, id).toBe(AT_ONCE_MARKER);
      expect(first.if, id).toBeUndefined();
      // Each leg is named `<job> (<index>/<total>)`, which ties it to its
      // matrix in the count.
      expect(job.name, id).toMatch(
        new RegExp(
          `^${id} \\(\\$\\{\\{ matrix\\.\\w+ \\}\\}/\\$\\{\\{ strategy\\.job-total \\}\\}\\)$`,
        ),
      );
    }
    expect(
      AT_ONCE_STEP.test(
        AT_ONCE_MARKER.replace('${{ strategy.max-parallel }}', '2'),
      ),
    ).toBe(true);
  });

  const leg = (matrix, index, total, status, atOnce) => ({
    name: `${matrix} (${index}/${total})`,
    status,
    steps:
      status === 'in_progress' && atOnce != null
        ? [{name: `Run at most ${atOnce} legs at once`, status: 'completed'}]
        : [],
  });
  const matrix = (name, total, running, atOnce) =>
    Array.from({length: total}, (_, i) =>
      leg(name, i + 1, total, i < running ? 'in_progress' : 'queued', atOnce),
    );

  it('counts no more live legs of a matrix than its max-parallel', () => {
    // Two legs run, six wait for them: the run holds two runners.
    expect(liveJobs(matrix('test-node', 8, 2, 2))).toBe(2);
    // At full width every leg runs, and every leg counts.
    expect(liveJobs(matrix('test-node', 8, 8, 8))).toBe(8);
    // Fewer live legs than the limit count as they are.
    expect(liveJobs(matrix('test-ui', 4, 1, 2).slice(0, 1))).toBe(1);
    // Each matrix by its own limit, beside jobs that are no leg.
    expect(
      liveJobs([
        ...matrix('test-node', 8, 2, 2),
        ...matrix('test-ui', 4, 2, 2),
        {name: 'docsite-build', status: 'in_progress', steps: []},
        {name: 'typecheck', status: 'queued', steps: []},
        {name: 'build', status: 'completed', steps: []},
      ]),
    ).toBe(6);
  });

  it('counts every live leg of a matrix whose running legs name no limit', () => {
    // A matrix without max-parallel, or legs not yet past their first step.
    expect(liveJobs(matrix('pr-interaction', 6, 6))).toBe(6);
    expect(liveJobs(matrix('test-node', 8, 0, 2))).toBe(8);
    expect(liveJobs(matrix('test-node', 8, 2))).toBe(8);
  });
});

describe('the shared count', () => {
  it("is loaded from the action's own folder, which its checkout holds", () => {
    // A wrong path would start every run without waiting: each admission
    // step continues on error.
    expect(action.runs.steps[0].env.COUNT_MODULE).toBe(
      '${{ github.action_path }}/count.mjs',
    );
    expect(script).toContain('pathToFileURL(process.env.COUNT_MODULE).href');
    expect(fs.existsSync(COUNT_MODULE)).toBe(true);
    for (const job of [ci.jobs.room, ci.jobs.admission]) {
      const checkout = job.steps.find(step =>
        String(step.uses ?? '').startsWith('actions/checkout'),
      );
      expect(checkout.with['sparse-checkout'].split('\n')).toContain(
        '.github/actions/ci-admission',
      );
    }
  });
});

describe('ci admission', () => {
  afterEach(() => vi.useRealTimers());
  afterEach(() => vi.restoreAllMocks());
  const OWN = 1;
  const NOW = Date.parse('2026-11-01T02:00:00Z');
  const ago = minutes => new Date(NOW - minutes * 60_000).toISOString();
  const busy = count =>
    Array.from({length: count}, () => ({status: 'in_progress', steps: []}));
  /** A CI or Main run admitted `admittedMinutesAgo` ago with `live` jobs running. */
  const admittedRun = (
    id,
    live,
    {
      event = 'pull_request',
      path = '.github/workflows/ci.yml',
      admittedMinutesAgo = 10,
    } = {},
  ) => ({
    id,
    status: 'in_progress',
    event,
    path,
    jobs: [
      {
        status: 'completed',
        steps: [
          {
            name: STEP,
            status: 'completed',
            completed_at: ago(admittedMinutesAgo),
          },
        ],
      },
      ...busy(live),
    ],
  });
  /** A CI or Main run still waiting in its admission step. */
  const waitingRun = (
    id,
    {event = 'pull_request', path = '.github/workflows/ci.yml'} = {},
  ) => ({
    id,
    status: 'in_progress',
    event,
    path,
    jobs: [
      {status: 'in_progress', steps: [{name: STEP, status: 'in_progress'}]},
    ],
  });
  const slim = id => ({
    id,
    status: 'in_progress',
    event: 'workflow_run',
    path: '.github/workflows/pr-comment.yml',
  });
  const prs = (count, live = 12) =>
    Array.from({length: count}, (_, i) => admittedRun(10 + i, live));
  const slims = count => Array.from({length: count}, (_, i) => slim(500 + i));

  async function admit({
    active = [],
    peak = 12,
    isMain = false,
    merge = false,
    labels = [],
    pull = {},
    error,
    maxWait = 15,
    maxLooks = 8,
    budget = 4000,
    latencyMs = 0,
    random = 0,
    phase = 'whole',
    fits = '',
    started = '',
    looked = '',
    next = '',
    legWidths = '{}',
    wide = '',
    labelers = {},
    permissions = {},
    ceiling = REPLAY_CEILING,
  } = {}) {
    vi.useFakeTimers({now: NOW});
    vi.spyOn(Math, 'random').mockReturnValue(random);
    const lookTimes = [];
    let looks = 0;
    let calls = 0;
    const logs = {info: [], warning: [], notice: []};
    const outputs = {};
    const runs = () => (typeof active === 'function' ? active(looks) : active);
    const github = {
      // Who applied each label, newest last, as the pull request's timeline
      // reads it.
      graphql: async () => ({
        repository: {
          pullRequest: {
            timelineItems: {
              nodes: Object.entries(labelers).map(([name, login]) => ({
                actor: {login},
                label: {name},
              })),
            },
          },
        },
      }),
      rest: {
        repos: {
          getCollaboratorPermissionLevel: async ({username}) => {
            const permission = permissions[username];
            if (permission instanceof Error) throw permission;
            return {data: {permission: permission ?? 'none'}};
          },
        },
        actions: {
          listWorkflowRunsForRepo: async ({status, event, per_page}) => {
            if (error) throw error;
            expect([event, per_page]).toEqual([undefined, 100]);
            calls += 1;
            if (latencyMs > 0)
              await new Promise(resolve => setTimeout(resolve, latencyMs));
            if (status === 'in_progress') {
              looks += 1;
              lookTimes.push(Date.now() - NOW);
            }
            return {
              data: {
                workflow_runs: runs().filter(run => run.status === status),
              },
              headers: {
                'x-ratelimit-remaining': String(
                  typeof budget === 'function' ? budget() : budget,
                ),
              },
            };
          },
          listJobsForWorkflowRun: async ({run_id, per_page, page}) => {
            // Pages of 100; after a 502 or 504, 30, 15 and 1 (count.mjs readAllJobs).
            expect([100, 30, 15, 1]).toContain(per_page);
            calls += 1;
            const jobs = runs().find(run => run.id === run_id)?.jobs ?? [];
            return {
              data: {jobs: jobs.slice((page - 1) * per_page, page * per_page)},
            };
          },
        },
      },
    };
    const core = {
      info: message => logs.info.push(message),
      warning: message => logs.warning.push(message),
      notice: message => logs.notice.push(message),
      setOutput: (name, value) => (outputs[name] = value),
    };
    const context = {
      eventName: isMain || merge ? 'workflow_dispatch' : 'pull_request',
      repo: {owner: 'o', repo: 'r'},
      runId: OWN,
      payload:
        isMain || merge
          ? {}
          : {
              pull_request: {
                draft: false,
                head: {repo: {full_name: 'o/r'}},
                labels: labels.map(name => ({name})),
                ...pull,
              },
            },
    };
    Object.assign(process.env, {
      COUNT_MODULE,
      RUN_LABELS_MODULE,
      PEAK: String(peak),
      MAIN: String(isMain),
      LABEL_LEGS: '{"ci:run-visual": 6}',
      MAX_WAIT_MINUTES: String(maxWait),
      MAX_LOOKS: String(maxLooks),
      PHASE: phase,
      FITS: fits,
      STARTED: started,
      LOOKS: looked,
      NEXT: next,
      LEG_WIDTHS: legWidths,
      WIDE: wide,
    });
    // The script loads the shared count with `import()`, which a function
    // built here cannot call; the test passes it in.
    const done = new AsyncFunction(
      'github',
      'context',
      'core',
      'importModule',
      script.replaceAll('await import(', 'await importModule('),
    )(github, context, core, async specifier => {
      if (specifier === 'node:url') return preloaded['node:url'];
      if (specifier.includes('run-labels')) return preloaded.runLabels;
      // Incident replays calibrated at the 11/01 ceiling run at it.
      return ceiling === CEILING
        ? preloaded.count
        : {...preloaded.count, CI_CEILING: ceiling};
    });
    // Observed here; `await done` below still rethrows a failure.
    done.catch(() => {});
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    await done;
    return {...logs, looks, calls, lookTimes, outputs};
  }

  it('holds CI to 120 concurrent jobs', async () => {
    expect(CEILING).toBe(120);
    expect(preloaded.count.CI_CEILING).toBe(120);
    // Small workflows at their floor (18) and 82 live jobs: 100 other jobs.
    // A run of 20 fits exactly at the ceiling.
    const fits = await admit({
      active: [admittedRun(10, 82)],
      peak: 20,
      ceiling: CEILING,
    });
    expect(fits.looks).toBe(1);
    expect(fits.info.at(-2)).toContain('about 100 other jobs + 20 <= 120');
    // One more job leaves no room: 101 + 20 = 121 waits.
    const over = await admit({
      active: [admittedRun(10, 83)],
      peak: 20,
      ceiling: CEILING,
      maxWait: 12,
      maxLooks: 2,
    });
    expect(over.looks).toBeGreaterThan(1);
    expect(over.info).toContain('Waiting for room: about 101 other jobs + 20.');
  });

  it('agrees with a capacity tool on a full queue: the same count, and no room for either', async () => {
    // Six pull-request runs at 15 live jobs, one waiting, and small
    // workflows: 90 + 1 + 18 = 109 other jobs, no room for a run of 16 under
    // the shipped ceiling, which both readings use.
    const active = [...prs(6, 15), waitingRun(40), ...slims(3)];
    // The tool's reading: the shared count as a command, through a stub `gh`
    // that answers from the same runs.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-agree-'));
    try {
      const fixture = {
        'repos/o/r/actions/runs?status=in_progress': {
          workflow_runs: active.map(({jobs, ...run}) => run),
        },
        'repos/o/r/actions/runs?status=queued': {workflow_runs: []},
        ...Object.fromEntries(
          active.map(run => [
            `repos/o/r/actions/runs/${run.id}/jobs`,
            {jobs: run.jobs ?? []},
          ]),
        ),
      };
      fs.writeFileSync(path.join(dir, 'fixture.json'), JSON.stringify(fixture));
      fs.writeFileSync(
        path.join(dir, 'gh'),
        [
          `#!${process.execPath}`,
          "const fixture = require(require('path').join(__dirname, 'fixture.json'));",
          'const route = process.argv[3];',
          'const key = Object.keys(fixture).sort((a, b) => b.length - a.length).find(prefix => route.startsWith(prefix));',
          'if (key == null) process.exit(1);',
          'process.stdout.write(JSON.stringify(fixture[key]));',
          '',
        ].join('\n'),
        {mode: 0o755},
      );
      const tool = spawnSync(
        process.execPath,
        [COUNT_MODULE, '--repo', 'o/r', '--peak', '16'],
        {
          encoding: 'utf8',
          env: {...process.env, PATH: `${dir}:${process.env.PATH}`},
        },
      );
      expect(tool.status, tool.stderr).toBe(0);
      const reading = JSON.parse(tool.stdout);
      // Admission's first look on the same runs.
      const result = await admit({
        active,
        peak: 16,
        maxWait: 12,
        maxLooks: 2,
        ceiling: CEILING,
      });
      const look = result.info.find(line =>
        line.startsWith('Waiting for room: about '),
      );
      expect(look).toBeDefined();
      const admissionOthers = Number(/about (\d+) other jobs/.exec(look)[1]);
      expect(reading.others).toBe(admissionOthers);
      expect(reading.fits).toBe(false);
      expect(admissionOthers + 16).toBeGreaterThan(CEILING);
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  it("admits at once at today's load: 56 live jobs and many pull-request runs waiting", async () => {
    // 2026-11-01 ~01:50Z: 56 jobs ran, a dozen of them the waiting jobs of
    // pull-request runs. The first estimate counted each waiting run at 12 and
    // saw about 180 jobs, so every run waited out its twelve minutes. Counting
    // what runs: 33 + 11 + 12 waiting jobs + 18 kept for small workflows + this
    // run's 16 = 90.
    const active = [
      ...prs(3, 11),
      admittedRun(30, 11, {
        event: 'push',
        path: '.github/workflows/deploy.yml',
      }),
      ...Array.from({length: 12}, (_, i) => waitingRun(40 + i)),
      ...slims(8),
    ];
    const result = await admit({active, peak: 16, maxWait: 12, maxLooks: 2});
    expect(result.looks).toBe(1);
    expect(result.warning).toEqual([]);
    // Two run listings plus one jobs call per CI or Main run.
    expect(result.calls).toBe(2 + 3 + 1 + 12);
  });

  it("starts a main release-check at tonight's load on its second look, which the three-minute floor still held", async () => {
    // 2026-11-01 10:12Z: a release-check on main waited 579 s, its looks
    // reading 85, 83, 64, 60 and 50 other jobs + 36. Tonight's load: CI 38 and
    // Main 6 live, small workflows 5, nine stale runs. 44 + 18 + 36 = 98 is
    // over ninety, so it waits while pull-request runs yield to it; once one
    // pull-request run's 12 jobs end, 32 + 18 + 36 = 86 fits. The runs were
    // admitted under a minute ago, so their jobs have all appeared; the old
    // three-minute window still counted them at their most on the second
    // look, two minutes later, and kept the check waiting.
    const stale = Array.from({length: 9}, (_, i) => ({
      ...slim(720 + i),
      status: 'queued',
      updated_at: ago(3 * 24 * 60),
    }));
    const rest = [
      admittedRun(92, 2, {admittedMinutesAgo: 0.9}),
      admittedRun(93, 7, {admittedMinutesAgo: 0.85}),
      admittedRun(94, 9, {admittedMinutesAgo: 6.6}),
      admittedRun(95, 8, {admittedMinutesAgo: 0.8}),
      admittedRun(96, 6, {
        event: 'push',
        path: '.github/workflows/deploy.yml',
        admittedMinutesAgo: 0.9,
      }),
      ...slims(5),
      ...stale,
    ];
    const tonight = [admittedRun(91, 12, {admittedMinutesAgo: 0.9}), ...rest];
    const result = await admit({
      active: look => (look < 2 ? tonight : rest),
      isMain: true,
      peak: 36,
    });
    expect(result.looks).toBe(2);
    expect(result.warning).toEqual([]);
    expect(result.info).toContain(
      'Waiting for room: about 62 other jobs + 36.',
    );
    expect(result.info.at(-2)).toContain('about 50 other jobs + 36 <= 90');
    // The second look comes about two minutes in.
    expect(result.lookTimes[1]).toBeLessThanOrEqual(2 * 60_000 + 20_000);
  });

  it('counts live jobs, and a run admitted in the last 45 seconds at least at its most', async () => {
    // 4 x 12 live + 18 small + 13 = 79: room.
    expect((await admit({active: prs(4), peak: 13})).looks).toBe(1);
    // A run admitted 30 s ago with 2 jobs so far counts its planned 16 (95);
    // one admitted a minute ago has all its jobs, and counts its 2 (81).
    const fresh = admittedRun(60, 2, {admittedMinutesAgo: 0.5});
    const settled = admittedRun(60, 2, {admittedMinutesAgo: 1});
    expect(
      (await admit({active: [...prs(4), fresh], peak: 13})).looks,
    ).toBeGreaterThan(1);
    expect((await admit({active: [...prs(4), settled], peak: 13})).looks).toBe(
      1,
    );
  });

  it('counts the matrix legs max-parallel holds back as holding no runner', async () => {
    // 4 x 12 live + 18 small = 66. A run with two Node legs running and six
    // held back holds 2 (88 with a peak of 20: room); counted as 8 live jobs
    // it would leave none (94).
    const legs = (atOnce, running) =>
      Array.from({length: 8}, (_, i) => ({
        name: `test-node (${i + 1}/8)`,
        status: i < running ? 'in_progress' : 'queued',
        steps:
          i < running
            ? [
                {
                  name: `Run at most ${atOnce} legs at once`,
                  status: 'completed',
                },
              ]
            : [],
      }));
    const tight = admittedRun(70, 0);
    tight.jobs.push(...legs(2, 2));
    expect((await admit({active: [...prs(4), tight], peak: 20})).looks).toBe(1);
    const full = admittedRun(70, 0);
    full.jobs.push(...legs(8, 8));
    expect(
      (await admit({active: [...prs(4), full], peak: 20})).looks,
    ).toBeGreaterThan(1);
  });

  it("admits at once at tonight's load, which the three-minute floor and stale runs counted far over ninety", async () => {
    // 2026-11-01 ~10:00Z: 49 jobs ran (CI 38, Main 6, small workflows 5)
    // while pull-request runs waited twelve minutes, "about 81 other jobs".
    // Runs admitted one to three minutes ago were counted at 16 or 14 though
    // their jobs had all appeared, and GitHub still listed nine long-finished
    // runs as queued.
    const stale = Array.from({length: 9}, (_, i) => ({
      ...slim(700 + i),
      status: 'queued',
      updated_at: ago(3 * 24 * 60),
    }));
    const active = [
      admittedRun(81, 12, {admittedMinutesAgo: 2.2}),
      admittedRun(82, 2, {admittedMinutesAgo: 2}),
      admittedRun(83, 7, {admittedMinutesAgo: 1.5}),
      admittedRun(84, 9, {admittedMinutesAgo: 6.6}),
      admittedRun(85, 8, {admittedMinutesAgo: 1}),
      admittedRun(86, 6, {
        event: 'push',
        path: '.github/workflows/deploy.yml',
        admittedMinutesAgo: 2,
      }),
      ...slims(5),
      ...stale,
    ];
    // 38 + 6 live + 18 kept for small workflows + this run's 16 = 78.
    const result = await admit({active, peak: 16, maxWait: 12, maxLooks: 2});
    expect(result.looks).toBe(1);
    expect(result.warning).toEqual([]);
    // Every look logs what each run counted, and the stale runs it ignored.
    const look = result.info.find(line => line.startsWith('Look 1:'));
    expect(look).toContain('ci 81 pull_request: 12 live');
    expect(look).toContain('deploy 86 push: 6 live');
    expect(look).toContain('Small workflows 5 (pr-comment 5), counted as 18.');
    expect(look).toContain('Ignored 9 stale runs.');
    expect(result.info.at(-2)).toContain('about 62 other jobs + 16 <= 90');
  });

  describe('room for the Storybook build, then the rest of the run', () => {
    it('lets the build start when it fits alone, and records that the run did not', async () => {
      // 5 x 12 + 18 + 1 = 79 fits the build; + 16 = 94 does not fit the run.
      const result = await admit({
        active: prs(5),
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
      });
      expect(result.looks).toBe(1);
      // Near room (four over), so that look spent none of the run's two.
      expect(result.outputs).toMatchObject({fits: 'false', looks: '0'});
      expect(result.outputs.full).toBeUndefined();
      expect(result.info.at(-2)).toContain('Room for the Storybook build');
    });

    it('holds the build too when there is no room even for it', async () => {
      // 7 x 12 + 18 = 102: not one more job fits, and room is further than ten
      // jobs away, so nothing of the run starts and it keeps its two looks.
      const result = await admit({
        active: prs(7),
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
      });
      expect(result.looks).toBe(2);
      expect(result.warning[0]).toContain('Still no room');
    });

    it('records that the whole run fit, so the rest starts without a look', async () => {
      const room = await admit({active: prs(2), peak: 16, phase: 'room'});
      expect(room.outputs.fits).toBe('true');
      const rest = await admit({
        active: prs(2),
        peak: 16,
        phase: 'rest',
        fits: 'true',
        started: String(NOW),
        looked: '1',
      });
      expect(rest).toMatchObject({looks: 0, calls: 0});
    });

    it('starts the rest at once when room did not measure the run', async () => {
      // Room started on an API error or a low budget: it set no `fits`.
      for (const fits of ['']) {
        const rest = await admit({
          active: prs(6),
          peak: 16,
          phase: 'rest',
          fits,
          started: String(NOW),
          looked: '1',
          maxWait: 12,
          maxLooks: 2,
        });
        expect(rest).toMatchObject({looks: 0, calls: 0});
        expect(rest.info).toContain('Room did not measure the run; starting.');
      }
      // A failed room lookup sets looks but not fits.
      const room = await admit({
        active: prs(6),
        peak: 16,
        phase: 'room',
        error: new Error('rate limited'),
      });
      expect(room.outputs.fits ?? '').toBe('');
    });

    it('carries the wait on from room: its clock, its looks and its next look', async () => {
      // Far from room (7 x 12 + 18 + 16 = 118): room planned the second look
      // at the end of the twelve-minute wait, and the rest looks then.
      const far = await admit({
        active: prs(7),
        peak: 16,
        phase: 'rest',
        fits: 'false',
        started: String(NOW),
        looked: '1',
        next: String(NOW + 11.67 * 60_000),
        maxWait: 12,
        maxLooks: 2,
      });
      expect(far.looks).toBe(1);
      expect(far.lookTimes[0]).toBeGreaterThan(11 * 60_000);
      expect(far.lookTimes[0]).toBeLessThanOrEqual(12 * 60_000);
      // Near room, room planned the next look four minutes on.
      const near = await admit({
        active: prs(5),
        peak: 16,
        phase: 'rest',
        fits: 'false',
        started: String(NOW),
        looked: '0',
        next: String(NOW + 4 * 60_000),
        maxWait: 12,
        maxLooks: 2,
      });
      expect(near.lookTimes[0]).toBeGreaterThanOrEqual(4 * 60_000);
      expect(near.lookTimes[0]).toBeLessThanOrEqual(4 * 60_000 + 20_000);
      // Room already spent both looks: a pull request decides on one more
      // look, at once, whether it may start at its longest wait; it may.
      const spent = await admit({
        active: prs(7),
        peak: 16,
        phase: 'rest',
        fits: 'false',
        started: String(NOW - 12 * 60_000),
        looked: '2',
        maxWait: 12,
        maxLooks: 2,
      });
      expect(spent.looks).toBe(1);
      expect(spent.lookTimes[0]).toBe(0);
      expect(spent.warning[0]).toContain('starting, the one pull-request run');
      expect(spent.outputs.full).toBeUndefined();
      // A main run there starts at once, without a look.
      const mainSpent = await admit({
        active: prs(7),
        peak: 16,
        isMain: true,
        phase: 'rest',
        fits: 'false',
        started: String(NOW - 15 * 60_000),
        looked: '8',
      });
      expect(mainSpent).toMatchObject({looks: 0, calls: 0});
    });

    it('leaves fits unset when a later look stops early, so the rest starts', async () => {
      // Room's first look finds no room even for the build (far over) and
      // records that the run did not fit; its second look meets a low budget
      // and stops.
      let looksSoFar = 0;
      const room = await admit({
        active: looks => {
          looksSoFar = looks;
          return prs(7);
        },
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 4,
        budget: () => (looksSoFar >= 2 ? 1000 : 4000),
      });
      expect(room.looks).toBe(2);
      expect(room.warning.at(-1)).toContain('API calls left this hour');
      expect(room.outputs.fits).toBe('');
      const rest = await admit({
        active: prs(7),
        peak: 16,
        phase: 'rest',
        fits: room.outputs.fits,
        started: String(NOW),
        looked: room.outputs.looks,
        maxWait: 12,
        maxLooks: 4,
      });
      expect(rest).toMatchObject({looks: 0, calls: 0});
    });

    it('looks at the end of the wait, never starts early, when room planned a look past it', async () => {
      // Room found the build room four minutes in, after a near look, with the
      // run then far over; its plan of four plus twelve minutes passes the
      // wait. The rest looks once at the end of the wait, then starts.
      vi.useFakeTimers({now: NOW});
      const started = NOW - 4 * 60_000;
      const rest = await admit({
        active: prs(7),
        peak: 16,
        phase: 'rest',
        fits: 'false',
        started: String(started),
        looked: '1',
        next: String(NOW + 11.67 * 60_000),
        maxWait: 12,
        maxLooks: 2,
      });
      expect(rest.looks).toBe(1);
      expect(rest.lookTimes[0]).toBeGreaterThan(7 * 60_000);
      expect(rest.lookTimes[0]).toBeLessThanOrEqual(8 * 60_000);
      expect(rest.warning[0]).toContain('Still no room');
    });

    it('plans the rest of the run four minutes on when room finds the build room and the run near it', async () => {
      // 5 x 12 + 18 = 78: the build fits; + 16 = 94 is four over, near room.
      const room = await admit({
        active: prs(5),
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
      });
      expect(room.outputs.looks).toBe('0');
      expect(Number(room.outputs.next) - NOW).toBe(4 * 60_000);
      // Far: 6 x 12 + 18 + 1 = 91 does not fit even the build; with 5 runs of
      // 14 (88), the build fits and the run, 16 more, is fourteen over.
      const wide = await admit({
        active: prs(5, 14),
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
      });
      expect(wide.outputs.looks).toBe('1');
      expect(Number(wide.outputs.next) - NOW).toBeGreaterThan(11 * 60_000);
    });

    it('sees a run as waiting while either of its waits is in progress', async () => {
      // Room is done and admission waits: a waiting pull-request run that holds
      // its waiting job and the build that found room.
      const twoWaits = {
        id: 77,
        status: 'in_progress',
        event: 'pull_request',
        path: '.github/workflows/ci.yml',
        jobs: [
          {
            status: 'completed',
            steps: [{name: STEP, status: 'completed', completed_at: ago(3)}],
          },
          {status: 'in_progress', steps: [{name: STEP, status: 'in_progress'}]},
          {status: 'in_progress', steps: []},
        ],
      };
      const result = await admit({active: [twoWaits], peak: 16});
      expect(result.info.find(line => line.startsWith('Look 1:'))).toContain(
        'ci 77 pull_request: 2 waiting',
      );
    });
  });

  describe('CI is full', () => {
    const waiting = count =>
      Array.from({length: count}, (_, i) => waitingRun(300 + i));

    it('lets an eleventh pull-request run wait instead of turning it away at once', async () => {
      // 5 x 12 + 10 waiting + 18 + 16 = 104: no room for the run, and ten
      // already wait, but room for its Storybook build (89 <= 90).
      const result = await admit({
        active: [...prs(5), ...waiting(10)],
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
      });
      expect(result.outputs.full).toBeUndefined();
      expect(result.info).toEqual(
        expect.arrayContaining([
          expect.stringContaining('Room for the Storybook build'),
        ]),
      );
      expect(result.warning.join('\n')).not.toContain('already waiting');
    });

    it('never turns away a merge-queue entry', async () => {
      // A merge-queue run is not `main`, and carries no pull request.
      const entry = await admit({
        active: [...prs(5), ...waiting(12)],
        peak: 16,
        phase: 'room',
        merge: true,
        maxWait: 12,
        maxLooks: 2,
      });
      expect(entry.outputs.full).toBeUndefined();
      // It waits (one job past room, so it looks every four minutes).
      expect(entry.looks).toBeGreaterThan(1);
    });

    it('lets a waiter wait, and never turns away a run that fits or a main run', async () => {
      const ninth = await admit({
        active: [...prs(5), ...waiting(9)],
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
      });
      expect(ninth.outputs.full).toBeUndefined();
      const fits = await admit({
        active: [...prs(1), ...waiting(12)],
        peak: 16,
        phase: 'room',
      });
      expect(fits.outputs).toMatchObject({fits: 'true'});
      expect(fits.outputs.full).toBeUndefined();
      const mainRun = await admit({
        active: [...prs(5), ...waiting(12)],
        peak: 37,
        isMain: true,
        phase: 'room',
      });
      expect(mainRun.outputs.full).toBeUndefined();
    });
  });

  describe('release-critical', () => {
    const waiting = count =>
      Array.from({length: count}, (_, i) => waitingRun(400 + i));
    // CI over its ceiling (7 x 12 + 10 waiting + 18 = 112), ten pull-request
    // runs and a main check waiting: no room for a run of 16 on any look.
    const full = () => [
      ...prs(7),
      ...waiting(10),
      waitingRun(499, {event: 'push', path: '.github/workflows/deploy.yml'}),
    ];

    it('starts a pull request labelled by someone with write access at once, on a full CI', async () => {
      for (const phase of ['room', 'rest', 'whole']) {
        const result = await admit({
          active: full(),
          peak: 16,
          phase,
          fits: phase === 'rest' ? 'false' : '',
          maxWait: 12,
          maxLooks: 2,
          labels: ['release-critical'],
          labelers: {'release-critical': 'maintainer'},
          permissions: {maintainer: 'write'},
        });
        expect(result.outputs).toMatchObject({
          fits: 'true',
          looks: '1',
          wide: 'false',
        });
        expect(result.outputs.full).toBeUndefined();
        // One look, to pick its legs' width; no wait.
        expect(result.looks).toBe(1);
        expect(result.lookTimes[0]).toBeLessThan(60_000);
        expect(result.notice.join('\n')).toContain(
          'release-critical: this run starts at once',
        );
      }
    });

    it('runs its legs at full width when its look finds room for them, and at tight width when CI is full', async () => {
      const trusted = {
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
        labels: ['release-critical'],
        labelers: {'release-critical': 'maintainer'},
        permissions: {maintainer: 'write'},
        legWidths: '{"test-node": {"tight": 2, "full": 8}}',
      };
      const empty = await admit({...trusted, active: []});
      expect(empty.outputs).toMatchObject({fits: 'true', wide: 'true'});
      expect(empty.notice.join('\n')).toContain('legs at full width');
      // An unlabelled run on the same empty CI gets the same width.
      const unlabelled = await admit({
        ...trusted,
        active: [],
        labels: [],
        labelers: {},
      });
      expect(unlabelled.outputs).toMatchObject({fits: 'true', wide: 'true'});
      const busy = await admit({...trusted, active: full()});
      expect(busy.outputs).toMatchObject({fits: 'true', wide: 'false'});
      expect(busy.notice.join('\n')).toContain('legs at tight width');
    });

    it('ignores the label when someone without write access applied it last, or the lookup fails', async () => {
      const unlabelled = await admit({
        active: full(),
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
      });
      // Without the label the run waits for room: it looks.
      expect(unlabelled.looks).toBeGreaterThan(0);
      const cases = [
        {
          labelers: {'release-critical': 'reader'},
          permissions: {reader: 'read'},
        },
        {labelers: {}, permissions: {}},
        {
          labelers: {'release-critical': 'maintainer'},
          permissions: {maintainer: new Error('lookup failed')},
        },
      ];
      for (const trust of cases) {
        const result = await admit({
          active: full(),
          peak: 16,
          phase: 'room',
          maxWait: 12,
          maxLooks: 2,
          labels: ['release-critical'],
          ...trust,
        });
        expect(result.outputs).toEqual(unlabelled.outputs);
        expect(result.looks).toBe(unlabelled.looks);
      }
    });

    it('changes nothing for a pull request without the label', async () => {
      const result = await admit({
        active: full(),
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
        labels: ['ci:run-visual'],
        labelers: {'ci:run-visual': 'maintainer'},
        permissions: {maintainer: 'write'},
      });
      expect(result.looks).toBeGreaterThan(0);
      expect(result.notice).toEqual([]);
    });
  });

  describe('one start at the longest wait at a time', () => {
    const at = minutes => new Date(NOW + minutes * 60_000).toISOString();
    /** A pull-request run admitted at `endedAt` minutes after its wait began `waited` minutes before. */
    const startedRun = (
      id,
      endedAt,
      waited,
      {jobs = 12, admission = 'success'} = {},
    ) => ({
      id,
      status: 'in_progress',
      event: 'pull_request',
      path: '.github/workflows/ci.yml',
      jobs: [
        {
          name: 'room',
          status: 'completed',
          steps: [
            {
              name: STEP,
              status: 'completed',
              started_at: at(endedAt - waited),
              completed_at: at(endedAt),
            },
          ],
        },
        admission == null
          ? {name: 'admission', status: 'queued', steps: []}
          : {
              name: 'admission',
              status: 'completed',
              conclusion: admission,
              steps: [],
            },
        ...busy(jobs),
      ],
    });
    /** A pull-request run waiting since `beganAt` minutes. */
    const waiter = (id, beganAt) => ({
      id,
      status: 'in_progress',
      event: 'pull_request',
      path: '.github/workflows/ci.yml',
      jobs: [
        {
          name: 'room',
          status: 'in_progress',
          steps: [{name: STEP, status: 'in_progress', started_at: at(beganAt)}],
        },
      ],
    });
    // Far from room all along, even for one job: 7 x 12 + 18 + 1 > 90 + 10.
    const full = prs(7);
    const atLimit = (active, more = {}) =>
      admit({
        active,
        peak: 16,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
        ...more,
      });

    it('still stops a run at its longest wait when more than ten that waited longer still wait', async () => {
      // The at-once stop at ten waiting runs is gone; the longest-wait stop stays.
      const longer = Array.from({length: 11}, (_, i) => waiter(90 + i, -1));
      const result = await atLimit([...full, ...longer]);
      expect(result.looks).toBe(2);
      expect(result.outputs.full).toBe('true');
      expect(result.warning.join('\n')).toContain(
        'CI is full: still no room after 12 minutes',
      );
      expect(result.warning.join('\n')).not.toContain('already waiting');
    });

    it('starts the whole run, once, when no other run started at its longest wait', async () => {
      const result = await atLimit(full);
      expect(result.looks).toBe(2);
      expect(result.warning).toEqual([
        expect.stringContaining(
          'starting, the one pull-request run to start at its longest wait for 10 minutes',
        ),
      ]);
      // The rest of the run starts without another wait.
      expect(result.outputs).toMatchObject({fits: 'true'});
      expect(result.outputs.full).toBeUndefined();
    });

    it('turns the run away while another started at its longest wait in the last ten minutes', async () => {
      // Run 80 waited twelve minutes and started three minutes before this
      // run's longest wait ends (at 12).
      const result = await atLimit([...full, startedRun(80, 9, 12)]);
      expect(result.outputs.full).toBe('true');
      expect(result.outputs.fits).toBe('false');
      expect(result.warning[0]).toContain(
        'CI is full: still no room after 12 minutes',
      );
      expect(result.warning[0]).toContain(
        'run 80 started at its longest wait 3 minutes ago',
      );
    });

    it('starts again once ten minutes have passed since the last start at the longest wait', async () => {
      const result = await atLimit([...full, startedRun(80, 1, 12)]);
      expect(result.outputs.full).toBeUndefined();
      expect(result.outputs.fits).toBe('true');
    });

    it('lets a run that has waited longer start first', async () => {
      const older = await atLimit([...full, waiter(81, -1)]);
      expect(older.outputs.full).toBe('true');
      expect(older.warning[0]).toContain(
        '1 pull-request run that waited longer still waits',
      );
      // A run that began waiting after this one does not hold it back.
      const younger = await atLimit([...full, waiter(82, 0.5)]);
      expect(younger.outputs.full).toBeUndefined();
      expect(younger.outputs.fits).toBe('true');
    });

    it('counts only pull-request runs that waited their longest, and not a fork CI was full for', async () => {
      const result = await atLimit([
        ...full,
        // Found room after six minutes.
        startedRun(83, 9, 6),
        // A run CI was full for: its admission failed, so it never started.
        startedRun(84, 9, 12, {admission: 'failure'}),
        // A main check that waited its longest.
        {...startedRun(85, 9, 15), event: 'workflow_dispatch'},
      ]);
      expect(result.outputs.full).toBeUndefined();
      expect(result.outputs.fits).toBe('true');
    });

    it('ranks a run out of time whose admission has not decided as a waiter, never as a start', async () => {
      // Run 86 began waiting first and ran out of time just before this one;
      // its admission has not decided yet. It goes first; this run is stopped,
      // and the reason names no run that did not start.
      const older = await atLimit([
        ...full,
        startedRun(86, 11.9, 12.1, {admission: null}),
      ]);
      expect(older.outputs.full).toBe('true');
      expect(older.warning[0]).toContain(
        '1 pull-request run that waited longer still waits',
      );
      expect(older.warning[0]).not.toContain('run 86 started');
      // One that began after this run does not hold it back.
      const younger = await atLimit([
        ...full,
        startedRun(87, 12, 11.5, {admission: null}),
      ]);
      expect(younger.outputs.fits).toBe('true');
    });

    it("compares wait starts on GitHub's clock, ties going to the lower run id", async () => {
      // This run's own wait step began 3 s before its script read the clock.
      // A run that began 1 s before the script, after this run's step, is
      // younger, not older.
      const own = {
        id: OWN,
        status: 'completed',
        event: 'pull_request',
        path: '.github/workflows/ci.yml',
        jobs: [
          {
            name: 'room',
            status: 'in_progress',
            steps: [{name: STEP, status: 'in_progress', started_at: at(-0.05)}],
          },
        ],
      };
      const younger = await atLimit([...full, own, waiter(88, -1 / 60)]);
      expect(younger.outputs.fits).toBe('true');
      // The same second: the lower run id waited longer.
      const tieLower = await atLimit([...full, own, {...waiter(0, -0.05)}]);
      expect(tieLower.outputs.full).toBe('true');
      const tieHigher = await atLimit([...full, own, waiter(89, -0.05)]);
      expect(tieHigher.outputs.fits).toBe('true');
    });

    it('never turns away a main run or a merge-queue entry at its longest wait', async () => {
      const recent = [...full, startedRun(80, 12, 12), waiter(81, -5)];
      const mainRun = await admit({
        active: recent,
        peak: 39,
        isMain: true,
        phase: 'room',
      });
      expect(mainRun.outputs.full).toBeUndefined();
      expect(mainRun.warning[0]).toContain('starting.');
      const entry = await admit({
        active: recent,
        peak: 16,
        merge: true,
        phase: 'room',
        maxWait: 12,
        maxLooks: 2,
      });
      expect(entry.outputs.full).toBeUndefined();
    });

    it('decides in the rest of the run too, when the Storybook build found room', async () => {
      const result = await admit({
        active: [...full, startedRun(80, 9, 12)],
        peak: 16,
        phase: 'rest',
        fits: 'false',
        started: String(NOW),
        looked: '1',
        next: String(NOW + 11.67 * 60_000),
        maxWait: 12,
        maxLooks: 2,
      });
      expect(result.outputs.full).toBe('true');
    });

    it('replays 11/02 19:06-19:20Z: ten runs out of time together start one at a time', async () => {
      // Ten pull-request runs began waiting a few seconds apart while a main
      // check waited; all ran out of time within two minutes. Each decides at
      // its own limit, seeing the runs that decided before it.
      const began = Array.from({length: 10}, (_, i) => i * 0.2);
      const decided = [];
      for (const [i, b] of began.entries()) {
        const before = decided
          .map(({id, start, at: endedAt}) =>
            start ? startedRun(id, endedAt - b, 12) : null,
          )
          .filter(Boolean);
        const later = began
          .slice(i + 1)
          .map((c, k) => waiter(200 + i + 1 + k, c - b));
        const result = await atLimit([...full, ...before, ...later]);
        decided.push({
          id: 200 + i,
          start: result.outputs.full !== 'true',
          at: b + 12,
        });
      }
      expect(decided.filter(d => d.start)).toHaveLength(1);
      expect(decided[0].start).toBe(true);
    });
  });

  it("keeps room for small workflows' measured most", async () => {
    expect((await admit({active: [...prs(5), ...slims(18)]})).looks).toBe(1);
    expect(
      (await admit({active: [...prs(5), ...slims(19)]})).looks,
    ).toBeGreaterThan(1);
  });

  it('looks twice for a pull request, at once and after its longest wait', async () => {
    const full = prs(6); // 72 + 18 + 12 > 90
    const pull = await admit({active: full, maxWait: 12, maxLooks: 2});
    expect(pull.looks).toBe(2);
    expect(pull.warning[0]).toContain('after 12 minutes');
    const freed = await admit({
      active: look => (look < 2 ? full : full.slice(1)),
      maxWait: 12,
      maxLooks: 2,
    });
    expect(freed).toMatchObject({looks: 2, warning: []});
  });

  it('waits out its second look even when the first is slow and the jitter long', async () => {
    // 8 s per run listing and a jitter of almost 20 s: the second look still
    // comes, about twelve minutes in, rather than giving up after one.
    const pull = await admit({
      active: prs(6),
      maxWait: 12,
      maxLooks: 2,
      latencyMs: 8_000,
      random: 0.999,
    });
    expect(pull.looks).toBe(2);
    expect(pull.lookTimes[1]).toBeGreaterThan(11 * 60_000);
    // Recorded once its first listing returns, 8 s after the look began.
    expect(pull.lookTimes[1]).toBeLessThanOrEqual(12 * 60_000 + 8_000);
  });

  it('looks every two minutes for a main run, for at most fifteen', async () => {
    const full = prs(5); // 60 + 18 + 36 > 90
    const stuck = await admit({active: full, isMain: true, peak: 36});
    expect(stuck.looks).toBe(8);
    expect(stuck.warning[0]).toContain('after 15 minutes');
    const freed = await admit({
      active: look => (look < 3 ? full : full.slice(3)),
      isMain: true,
      peak: 36,
    });
    expect(freed.looks).toBe(3);
  });

  it('starts a pull-request run within one two-minute look of a waiting main check starting', async () => {
    // 2026-11-01 16:16Z: a pull-request run yielded to a main push waiting
    // for room, slept to its second look twelve minutes later, though the push
    // started at 16:17. Here main waits two and a half minutes.
    const MAIN_WAIT = 150_000;
    const others = prs(3);
    const result = await admit({
      active: () =>
        Date.now() - NOW < MAIN_WAIT
          ? [
              ...others,
              waitingRun(71, {
                event: 'push',
                path: '.github/workflows/deploy.yml',
              }),
            ]
          : [
              ...others,
              admittedRun(71, 4, {
                event: 'push',
                path: '.github/workflows/deploy.yml',
              }),
            ],
      peak: 16,
      maxWait: 12,
      maxLooks: 2,
    });
    expect(result.warning).toEqual([]);
    const started = result.lookTimes.at(-1);
    expect(started).toBeGreaterThanOrEqual(MAIN_WAIT);
    expect(started - MAIN_WAIT).toBeLessThanOrEqual(2 * 60_000 + 20_000);
    // Yield looks do not spend the run's two looks.
    expect(result.looks).toBe(3);
  });

  it('looks every four minutes when a run is within ten jobs of room', async () => {
    // 2026-11-01 18:42Z: a pull-request run was two jobs over (64 live + 18
    // kept for small workflows + 16 = 98), and its only other look came
    // twelve minutes later. Here room frees five minutes in.
    const FREES = 5 * 60_000;
    const result = await admit({
      active: () => {
        const runs = [...prs(5), admittedRun(60, 4)];
        return Date.now() - NOW < FREES ? runs : runs.slice(1);
      },
      peak: 16,
      maxWait: 12,
      maxLooks: 2,
    });
    expect(result.warning).toEqual([]);
    // Looks at 0, about 4 and about 8 minutes: room by the third.
    expect(result.looks).toBe(3);
    expect(result.lookTimes[1]).toBeGreaterThanOrEqual(4 * 60_000);
    expect(result.lookTimes[1]).toBeLessThanOrEqual(4 * 60_000 + 20_000);
    expect(result.lookTimes[2] - FREES).toBeLessThanOrEqual(
      4 * 60_000 + 20_000,
    );
    // Near looks stay inside the twelve-minute wait.
    const stuck = await admit({
      active: [...prs(5), admittedRun(60, 4)],
      peak: 16,
      maxWait: 12,
      maxLooks: 2,
    });
    expect(stuck.looks).toBe(4);
    expect(stuck.lookTimes.at(-1)).toBeLessThanOrEqual(12 * 60_000);
    expect(stuck.warning[0]).toContain('Still no room');
  });

  it('keeps two looks when there is no room, a waiting main check or not', async () => {
    // 6 x 12 + 18 + 16 = 106: sixteen over, further than ten from room, so
    // neither the yield nor nearness shortens the wait.
    const result = await admit({
      active: [...prs(6), waitingRun(72, {event: 'workflow_dispatch'})],
      peak: 16,
      maxWait: 12,
      maxLooks: 2,
    });
    expect(result.looks).toBe(2);
    expect(result.lookTimes[1]).toBeGreaterThan(11 * 60_000);
  });

  it('queues waiting main runs by when they began, so two never block each other', async () => {
    // Two main dispatches waiting at once each counted the other's whole peak
    // (48), so neither fit beside a quiet CI and both waited their two hours.
    const mainSince = (id, minutes) => {
      const run = waitingRun(id, {event: 'workflow_dispatch'});
      run.jobs[0].steps[0].started_at = new Date(
        NOW - minutes * 60_000,
      ).toISOString();
      return run;
    };
    // This main run began waiting before the other: the younger one holds
    // only its waiting job. 2 x 12 + 1 + 18 + 37 = 80 fits.
    const older = await admit({
      active: [...prs(2), mainSince(70, -1)],
      peak: 37,
      isMain: true,
      maxWait: 120,
      maxLooks: 30,
    });
    expect(older.looks).toBe(1);
    expect(older.outputs.fits).toBe('true');
    expect(older.info.find(line => line.startsWith('Look 1:'))).toContain(
      'ci 70 workflow_dispatch: 1 waiting',
    );
    // A main run that began waiting earlier still goes first: its whole peak
    // counts. 2 x 12 + 48 + 18 + 37 = 127 does not fit.
    const younger = await admit({
      active: look =>
        look < 2
          ? [...prs(2), mainSince(70, 5)]
          : [...prs(2), admittedRun(70, 1, {event: 'workflow_dispatch'})],
      peak: 37,
      isMain: true,
      maxWait: 120,
      maxLooks: 30,
    });
    expect(younger.looks).toBeGreaterThan(1);
    expect(younger.info.find(line => line.startsWith('Look 1:'))).toContain(
      'ci 70 workflow_dispatch: 48 waiting',
    );
  });

  it('compares two main runs that began waiting in the same second on one clock, the lower run id first', async () => {
    // GitHub records wait starts in whole seconds, after this run's own clock
    // read them: compared on that one clock, a tie goes to the lower run id.
    const sameSecond = new Date(NOW - 3_000).toISOString();
    const own = {
      ...waitingRun(OWN, {event: 'workflow_dispatch'}),
      status: 'queued',
    };
    own.jobs[0].steps[0].started_at = sameSecond;
    const other = id => {
      const run = waitingRun(id, {event: 'workflow_dispatch'});
      run.jobs[0].steps[0].started_at = sameSecond;
      return run;
    };
    const first = await admit({
      active: [own, ...prs(2), other(70)],
      peak: 37,
      isMain: true,
      maxWait: 120,
      maxLooks: 30,
    });
    expect(first.info.find(line => line.startsWith('Look 1:'))).toContain(
      'ci 70 workflow_dispatch: 1 waiting',
    );
    expect(first.outputs.fits).toBe('true');
    const second = await admit({
      active: look =>
        look < 2
          ? [own, ...prs(2), other(0)]
          : [own, ...prs(2), admittedRun(0, 1, {event: 'workflow_dispatch'})],
      peak: 37,
      isMain: true,
      maxWait: 120,
      maxLooks: 30,
    });
    expect(second.info.find(line => line.startsWith('Look 1:'))).toContain(
      'ci 0 workflow_dispatch: 48 waiting',
    );
  });

  it("still counts a waiting main run's whole peak for a pull-request run", async () => {
    const run = waitingRun(70, {event: 'workflow_dispatch'});
    run.jobs[0].steps[0].started_at = new Date(NOW + 60_000).toISOString();
    const result = await admit({
      active: [...prs(2), run],
      peak: 16,
      maxWait: 12,
      maxLooks: 2,
    });
    expect(result.info.find(line => line.startsWith('Look 1:'))).toContain(
      'ci 70 workflow_dispatch: 48 waiting',
    );
  });

  it("yields to a waiting main run only for that wait's first fifteen minutes", async () => {
    const mainSince = minutes => {
      const run = waitingRun(70, {event: 'workflow_dispatch'});
      run.jobs[0].steps[0].started_at = new Date(
        Date.now() - minutes * 60_000,
      ).toISOString();
      return run;
    };
    // Fourteen minutes in, a pull-request run that would fit still yields.
    expect(
      (await admit({active: () => [mainSince(14)], maxWait: 12, maxLooks: 2}))
        .looks,
    ).toBeGreaterThan(1);
    // Sixteen minutes in, it starts at once; the main run still counts its peak.
    expect(
      (await admit({active: () => [mainSince(16)], maxWait: 12, maxLooks: 2}))
        .looks,
    ).toBe(1);
  });

  it('lets a waiting main run go first, counting its whole peak; never waits for a pull-request run', async () => {
    const mainWaiting = waitingRun(70, {event: 'workflow_dispatch'});
    const held = await admit({
      active: look =>
        look < 2
          ? [mainWaiting]
          : [admittedRun(70, 30, {event: 'workflow_dispatch'})],
      maxWait: 12,
      maxLooks: 2,
    });
    expect(held.looks).toBe(2);
    // It would fit but yields, so it looks again in two minutes, not twelve.
    expect(held.lookTimes[1]).toBeLessThanOrEqual(2 * 60_000 + 20_000);
    // A waiting pull-request run whose Storybook build started beside its
    // wait holds both: 48 + 2 x 4 + 18 + 16 = 90 fits; a fifth does not.
    const building = id => ({
      ...waitingRun(id),
      jobs: [...waitingRun(id).jobs, {status: 'in_progress', steps: []}],
    });
    const withBuilds = count =>
      Array.from({length: count}, (_, i) => building(90 + i));
    expect(
      (await admit({active: [...prs(4), ...withBuilds(4)], peak: 16})).looks,
    ).toBe(1);
    expect(
      (await admit({active: [...prs(4), ...withBuilds(5)], peak: 16})).looks,
    ).toBeGreaterThan(1);
    // Other pull-request runs waiting for room hold only their waiting jobs:
    // 48 + 8 waiting + 18 + 16 = 90 fits; a ninth waiting run does not.
    const waiting = count =>
      Array.from({length: count}, (_, i) => waitingRun(80 + i));
    expect(
      (await admit({active: [...prs(4), ...waiting(8)], peak: 16})).looks,
    ).toBe(1);
    expect(
      (await admit({active: [...prs(4), ...waiting(9)], peak: 16})).looks,
    ).toBeGreaterThan(1);
    // A main run does not wait for another main run's wait, but counts its peak.
    expect(
      (
        await admit({
          isMain: true,
          peak: 36,
          active: [
            waitingRun(73, {
              event: 'schedule',
              path: '.github/workflows/deploy.yml',
            }),
          ],
        })
      ).looks,
    ).toBe(1);
  });

  describe('the daily full WebKit run, which is report-only, yields', () => {
    // ci.yml names it "WebKit interaction of <commit>" (count.mjs
    // isDailyWebKit). Here it began waiting five minutes before the others.
    const daily = () => {
      const run = waitingRun(77, {event: 'workflow_dispatch'});
      run.display_title = 'WebKit interaction of 0123abc';
      run.jobs[0].steps[0].started_at = new Date(
        NOW - 5 * 60_000,
      ).toISOString();
      return run;
    };

    it('never delays a waiting release-check: it holds only its waiting job, though it began waiting first', async () => {
      // 20 + 1 + 18 + 48 = 87 fits under 90; at its peak of ten it would not.
      const check = await admit({
        active: [...prs(1, 20), daily()],
        peak: 48,
        isMain: true,
        maxWait: 120,
        maxLooks: 30,
      });
      expect(check.looks).toBe(1);
      expect(check.outputs.fits).toBe('true');
      expect(check.info.find(line => line.startsWith('Look 1:'))).toContain(
        'ci 77 workflow_dispatch: 1 waiting',
      );
    });

    it('never makes a pull-request run wait, such as a release interaction check or a merge-back', async () => {
      const pull = await admit({
        active: [...prs(2), daily()],
        peak: 16,
        maxWait: 12,
        maxLooks: 2,
      });
      expect(pull.looks).toBe(1);
      expect(pull.outputs.fits).toBe('true');
      expect(pull.info.join('\n')).not.toContain('a main check waiting');
    });

    it('waits for a waiting release-check, then starts once it runs', async () => {
      // The daily run admits as a dispatch with `main: false` (ci.yml).
      const releaseCheck = waitingRun(70, {event: 'workflow_dispatch'});
      const result = await admit({
        active: look =>
          look < 2
            ? [releaseCheck]
            : [admittedRun(70, 30, {event: 'workflow_dispatch'})],
        merge: true,
        peak: DAILY_WEBKIT_PEAK,
        maxWait: 120,
        maxLooks: 30,
      });
      expect(result.looks).toBe(2);
      expect(result.info.find(line => line.startsWith('Look 1:'))).toContain(
        'ci 70 workflow_dispatch: 48 waiting',
      );
      expect(result.outputs.fits).toBe('true');
    });
  });

  it("adds the jobs a pull request's opt-in labels bring", async () => {
    // 4 runs x 12 + 25 slim jobs: 73 + 12 fits; + 6 for the label does not.
    const active = [...prs(4), ...slims(25)];
    expect((await admit({active})).looks).toBe(1);
    expect(
      (await admit({active, labels: ['ci:run-visual']})).looks,
    ).toBeGreaterThan(1);
  });

  it('starts at once, with no API calls, for a pull request that runs no CI yet', async () => {
    const full = prs(8);
    for (const pull of [{draft: true}, {head: {repo: {full_name: 'fork/r'}}}]) {
      expect(await admit({active: full, pull})).toMatchObject({
        looks: 0,
        calls: 0,
      });
    }
    const labelled = await admit({
      active: full,
      labels: ['ci:run'],
      pull: {head: {repo: {full_name: 'fork/r'}}},
    });
    expect(labelled.looks).toBeGreaterThan(1);
  });

  it('starts rather than spend a low API budget, and when the API cannot be read', async () => {
    const low = await admit({active: prs(8), budget: 1499});
    expect(low).toMatchObject({looks: 1, calls: 1});
    expect(low.warning[0]).toContain('API calls left');
    const failed = await admit({error: new Error('API rate limit exceeded')});
    expect(failed.warning[0]).toContain('could not be checked');
  });

  describe('leg widths', () => {
    // Two matrices, with 3 and 6 more legs at full width: 9 in all.
    const legWidths =
      '{"test-node": {"tight": 2, "full": 5}, "swizzle-proof": {"tight": 2, "full": 8}}';
    // Five pull-request runs at 12 live jobs plus small workflows' 18: 78
    // other jobs. A run of 12 fits at tight width (90), not at full (99).
    it('runs the legs at full width when the look has room for every extra leg', async () => {
      const wide = await admit({active: prs(4), peak: 12, legWidths});
      // 66 + 12 + 9 = 87 <= 90.
      expect(wide.outputs).toMatchObject({fits: 'true', wide: 'true'});
      expect(wide.info.at(-2)).toContain('Legs run at full width: + 9 <= 90.');
    });

    it('runs them at tight width when the look has room only for the peak', async () => {
      const tight = await admit({active: prs(5), peak: 12, legWidths});
      expect(tight.outputs).toMatchObject({fits: 'true', wide: 'false'});
    });

    it('takes full width exactly at the ceiling, and tight one job past it', async () => {
      // 66 other jobs + 15 + 9 = 90; with a peak of 16, 91.
      const at = await admit({active: prs(4), peak: 15, legWidths});
      expect(at.outputs.wide).toBe('true');
      const past = await admit({active: prs(4), peak: 16, legWidths});
      expect(past.outputs).toMatchObject({fits: 'true', wide: 'false'});
    });

    it('carries the room look into the rest, which makes no look of its own', async () => {
      const room = await admit({
        active: prs(4),
        peak: 12,
        legWidths,
        phase: 'room',
      });
      expect(room.outputs).toMatchObject({fits: 'true', wide: 'true'});
      for (const wide of ['true', 'false']) {
        const rest = await admit({
          active: prs(6),
          peak: 12,
          legWidths,
          phase: 'rest',
          fits: 'true',
          wide,
          started: String(NOW),
          looked: '1',
        });
        expect(rest).toMatchObject({looks: 0, calls: 0});
        expect(rest.outputs.wide).toBe(wide);
      }
    });

    it('runs them at tight width on every start without room for them', async () => {
      // Room did not measure the run, the API failed, or the budget is low.
      const unmeasured = await admit({
        active: prs(1),
        peak: 12,
        legWidths,
        phase: 'rest',
        fits: '',
        wide: 'true',
        started: String(NOW),
      });
      expect(unmeasured.outputs.wide).toBe('false');
      const failed = await admit({
        peak: 12,
        legWidths,
        error: new Error('rate limited'),
      });
      expect(failed.outputs.wide).toBe('false');
      const low = await admit({
        active: prs(1),
        peak: 12,
        legWidths,
        budget: 10,
      });
      expect(low.outputs.wide).toBe('false');
      // A pull request that started at its longest wait without room.
      const atLimit = await admit({
        active: prs(6),
        peak: 12,
        legWidths,
        maxWait: 12,
        maxLooks: 2,
      });
      expect(atLimit.outputs).toMatchObject({fits: 'true', wide: 'false'});
    });

    it('counts another just-admitted run at the width its admission picked', async () => {
      // A run admitted 30 s ago with 2 jobs so far, and its full-width step
      // skipped (tight), run (full) or not reached yet (undecided).
      // Its room named the 9 jobs its legs add at full width.
      const justAdmitted = (marker, widen = 9) => {
        const run = admittedRun(60, 2, {admittedMinutesAgo: 0.5});
        run.jobs.push({
          status: 'completed',
          steps: [
            {
              name: `Hold ${widen} more jobs at full width`,
              status: 'completed',
            },
          ],
        });
        if (marker != null)
          run.jobs.push({
            status: 'completed',
            steps: [{name: WIDE_STEP, status: 'completed', conclusion: marker}],
          });
        return run;
      };
      // 18 small + 21 + 51 = 90 fits; at 21 + 9, 99 does not.
      const fitsBeside = async (marker, widen) =>
        (await admit({active: [justAdmitted(marker, widen)], peak: 51}))
          .looks === 1;
      expect(await fitsBeside('skipped')).toBe(true);
      expect(await fitsBeside('success')).toBe(false);
      expect(await fitsBeside(undefined)).toBe(false);
      // Its full width counts the jobs its own room named: none, none more.
      expect(await fitsBeside('success', 0)).toBe(true);
      expect(legWidth(justAdmitted('skipped').jobs)).toBe('tight');
      expect(legWidth(justAdmitted('success').jobs)).toBe('full');
      expect(legWidth(justAdmitted().jobs)).toBe(null);
    });

    it('leaves a run with no widening matrix as before', async () => {
      // A dispatch passes no widening matrix: it takes no full width, so its
      // admission skips the full-width step.
      const plain = await admit({active: prs(5), peak: 12});
      expect(plain.outputs).toMatchObject({fits: 'true', wide: 'false'});
      expect(plain.info.at(-2)).not.toContain('Legs run');
    });

    /** Runs the action's widths step for a `wide` the wait set. */
    const widthsFor = wide => {
      const step = action.runs.steps.find(item => item.id === 'widths');
      expect(step.if).toBe('always()');
      const out = path.join(
        fs.mkdtempSync(path.join(os.tmpdir(), 'widths-')),
        'out',
      );
      fs.writeFileSync(out, '');
      const result = spawnSync('bash', ['-c', step.run], {
        env: {
          ...process.env,
          LEG_WIDTHS: legWidths,
          WIDE: wide,
          GITHUB_OUTPUT: out,
        },
        encoding: 'utf8',
      });
      expect(result.status, result.stderr).toBe(0);
      return JSON.parse(/^widths=(.*)$/m.exec(fs.readFileSync(out, 'utf8'))[1]);
    };

    it('gives each matrix its full width when wide, and its tight width on any other end', () => {
      expect(widthsFor('true')).toEqual({'test-node': 5, 'swizzle-proof': 8});
      // A wait that ended early or threw set `wide` to 'false' or nothing.
      for (const wide of ['false', ''])
        expect(widthsFor(wide)).toEqual({'test-node': 2, 'swizzle-proof': 2});
    });
  });

  it('refuses a peak that is not a positive integer', async () => {
    await expect(admit({peak: 0})).rejects.toThrow('positive integer');
  });
});
