// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ci-stopped-run.test.mjs
 * @input .github/workflows/ci.yml
 * @output Tests that a fork's pull-request run that CI stops, for a full CI or
 *   a superseded head, fails no job and starts no work, that an admitted run
 *   still starts its work, and that another event's stopped run still fails
 *   (spec:AST-030 FR7, FR16)
 * @position Node test over the workflow; runs each stop step's shell script
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {AT_LIMIT_STOP_STEP} from '../actions/ci-admission/count.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const ci = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
);
const needsOf = job => [job.needs ?? []].flat();
const stepNamed = (id, name) => {
  const step = ci.jobs[id].steps.find(candidate => candidate.name === name);
  expect(step, `${id}: ${name}`).toBeDefined();
  return step;
};

// A fork's pull request a maintainer labelled `ci:run`: its token is
// read-only, so the run cannot cancel itself.
const FORK = {
  event_name: 'pull_request',
  run_attempt: '1',
  base_ref: 'main',
  head_ref: 'feature',
  ref: 'refs/pull/1/merge',
  repository: 'meta/astryx',
  triggering_actor: 'contributor',
  event: {
    pull_request: {
      draft: false,
      head: {repo: {full_name: 'contributor/astryx'}},
      labels: [{name: 'ci:run'}],
    },
  },
};

/**
 * Whether a job's `if` holds, read as GitHub reads it: without a status
 * function, every job it needs must have succeeded.
 */
function holds(condition, needs) {
  const expression = String(condition ?? 'true')
    .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
    .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]');
  const results = Object.values(needs).map(need => need.result);
  const succeeded = results.every(result => result === 'success');
  const hasStatus = /\b(always|cancelled|failure|success)\(\)/.test(expression);
  return Boolean(
    Function(
      'github',
      'needs',
      'inputs',
      'always',
      'cancelled',
      'success',
      'failure',
      'startsWith',
      'endsWith',
      'contains',
      'fromJSON',
      `return ${hasStatus ? '' : 'success() && '}(${expression});`,
    )(
      FORK,
      needs,
      {},
      () => true,
      () => false,
      () => succeeded,
      () => results.includes('failure'),
      (value, prefix) => String(value ?? '').startsWith(prefix),
      (value, suffix) => String(value ?? '').endsWith(suffix),
      (list, item) => [list ?? []].flat().includes(item),
      JSON.parse,
    ),
  );
}

/**
 * The jobs a fork's run starts, given what room reports and what admission
 * reports if it starts. Every other job that starts succeeds and reports no
 * outputs.
 */
function startedJobs({room, admission}) {
  // Admission starts as its own condition decides; when it starts, it
  // reports the given outputs.
  const done = {room};
  done.admission = holds(ci.jobs.admission.if, {room})
    ? {result: 'success', outputs: admission}
    : {result: 'skipped', outputs: {}};
  const pending = Object.keys(ci.jobs).filter(id => !(id in done));
  while (pending.length > 0) {
    const index = pending.findIndex(id =>
      needsOf(ci.jobs[id]).every(need => need in done),
    );
    expect(index, `a job whose needs never finish: ${pending}`).not.toBe(-1);
    const [id] = pending.splice(index, 1);
    const needs = Object.fromEntries(
      needsOf(ci.jobs[id]).map(need => [need, done[need]]),
    );
    done[id] = holds(ci.jobs[id].if, needs)
      ? {result: 'success', outputs: {}}
      : {result: 'skipped', outputs: {}};
  }
  return Object.keys(done).filter(id => done[id].result === 'success');
}

// Jobs a stopped run still starts: room itself, the required contexts, which
// report under their waiting names, ci-full, which says why, and the jobs
// that say why and read only a runner that never started.
const REPORTS_ONLY = [
  'room',
  'build',
  'test',
  'docsite-test',
  'ci-full',
  'test-native-swift',
  'test-react-native',
  'test-react-native-ios',
  'test-react-native-android',
];

/** Runs a stop step's script as Actions does (`bash -e`), with a `gh` stub. */
function runStep(step, env) {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-stopped-run-'));
  // A fork's read-only token cannot cancel its run.
  fs.writeFileSync(path.join(bin, 'gh'), '#!/bin/sh\nexit 1\n', {mode: 0o755});
  try {
    return spawnSync('bash', ['-e', '-c', step.run], {
      encoding: 'utf8',
      env: {
        PATH: `${bin}:${process.env.PATH}`,
        GITHUB_RUN_ID: '1',
        GITHUB_REPOSITORY: 'meta/astryx',
        ...env,
      },
    });
  } finally {
    fs.rmSync(bin, {recursive: true, force: true});
  }
}

describe('a pull-request run that CI stops (spec:AST-030 FR7, FR16)', () => {
  it.each([
    ['room found CI full', {room: {full: 'true'}, admission: {}}, []],
    [
      'room found a newer head',
      {room: {superseded: 'true'}, admission: {}},
      [],
    ],
    [
      'admission found CI full at its longest wait',
      {room: {}, admission: {full: 'true'}},
      // Room found room, so the Storybook build and the heavy-suite caps
      // started beside admission's wait, before it turned the run away.
      ['admission', 'heavy-ci', 'build-storybook'],
    ],
  ])('starts no work when %s', (_, {room, admission}, beside = []) => {
    const started = startedJobs({
      room: {result: 'success', outputs: room},
      admission,
    });
    expect(
      started.filter(id => !REPORTS_ONLY.includes(id) && !beside.includes(id)),
    ).toEqual([]);
  });

  it('starts its work once admission reports `go`', () => {
    const started = startedJobs({
      room: {result: 'success', outputs: {}},
      admission: {go: 'true'},
    });
    for (const id of [
      'repo-checks',
      'build-core',
      'typecheck',
      'ui-test-list',
      'run-labels',
    ])
      expect(started, id).toContain(id);
  });

  it('room takes no room for a superseded run: every step after its stop skips', () => {
    const steps = ci.jobs.room.steps;
    const stop = steps.findIndex(
      step => step.name === 'Stop for a superseded head',
    );
    const later = steps.slice(stop + 1);
    expect(later.map(step => step.name)).toContain(
      'Wait for room under the CI ceiling',
    );
    for (const step of later) {
      // These read only the outputs of steps above that skip for a superseded
      // run, so they skip too: the CI-full stop reads the wait's, and the
      // two holds read the leg plans'.
      if (
        /^steps\.(room|node-legs|swizzle-legs)\./.test(String(step.if)) &&
        !/steps\.(?!room|node-legs|swizzle-legs)/.test(String(step.if))
      )
        continue;
      expect(String(step.if), step.name).toMatch(
        /^steps\.head\.outputs\.superseded != 'true'( && |$)/,
      );
    }
  });

  it('admits a run only after its wait found room', () => {
    const admission = ci.jobs.admission;
    expect(String(admission.if)).toContain(
      "needs.room.outputs.full != 'true' && needs.room.outputs.superseded != 'true'",
    );
    expect(admission.outputs.go).toBe('${{ steps.go.outputs.go }}');
    const go = admission.steps.at(-1);
    expect(go.id).toBe('go');
    expect(go.if).toBe("steps.rest.outputs.full != 'true'");
    expect(go.run).toBe('echo "go=true" >> "$GITHUB_OUTPUT"');
    // The count reads this step to tell a run admission turned away, which
    // ends in success, from one that started at its longest wait.
    expect(admission.steps.at(-2).name).toBe(AT_LIMIT_STOP_STEP);
    // No job decides from admission's result, which succeeds for a run that
    // stopped.
    expect(
      fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
    ).not.toContain('needs.admission.result');
  });

  it.each([
    ['room', 'Stop for a superseded head', 'Superseded head'],
    ['room', 'Stop when CI is full', 'CI is full'],
    ['admission', 'Stop when CI is full at the longest wait', 'CI is full'],
  ])(
    '%s: "%s" says why and fails nothing on a pull request, and fails any other run',
    (id, name, title) => {
      const step = stepNamed(id, name);
      expect(step.env.EVENT).toBe('${{ github.event_name }}');
      const pull = runStep(step, {EVENT: 'pull_request'});
      expect(pull.status).toBe(0);
      expect(pull.stdout).toContain(`::notice title=${title}::`);
      const dispatch = runStep(step, {EVENT: 'workflow_dispatch'});
      expect(dispatch.status).toBe(1);
      expect(dispatch.stdout).toContain(`::error title=${title}::`);
    },
  );

  it("ci-full says why and fails nothing, though a fork's token cannot cancel the run", () => {
    const result = runStep(stepNamed('ci-full', 'Stop, CI is full'), {});
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('::notice title=CI is full::');
  });

  it.each([
    'test-native-swift',
    'test-react-native',
    'test-react-native-ios',
    'test-react-native-android',
  ])('%s fails only when admission refused a run that did not stop', id => {
    const step = stepNamed(id, 'Stop when CI admission refused the run');
    expect(needsOf(ci.jobs[id])).toContain('room');
    expect(step.if).toBe("needs.admission.outputs.go != 'true'");
    const stopped = runStep(step, {EVENT: 'pull_request', STOPPED: 'true'});
    expect(stopped.status).toBe(0);
    expect(stopped.stdout).toContain('::notice');
    const refused = runStep(step, {EVENT: 'pull_request', STOPPED: 'false'});
    expect(refused.status).toBe(1);
    expect(refused.stdout).toContain('::error');
  });
});
