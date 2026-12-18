// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file required-context-runners.test.mjs
 * @input .github/workflows/ci.yml, review-signal.yml, review-clear.yml and
 *   release-recheck.yml
 * @output Proves that no job behind a required context (build, test,
 *   docsite-test, and heavy-ci, which gates every build) and no admission job
 *   runs on ubuntu-slim; that every writer of review-required (review-signal's
 *   flag and spec-owner, review-clear's clear and the review-anchor job that
 *   starts it) takes ubuntu-latest; that the required joins, admission
 *   and scope jobs take ubuntu-latest, and 4-core-ubuntu only on this
 *   repository's release merge-back branch; and that no job the release-check
 *   needs runs on ubuntu-slim, its joins and the release re-check taking
 *   4-core-ubuntu on a person's release dispatch
 * @position Workflow contract test beside ci.yml's runner note. GitHub runs
 *   only a few ubuntu-slim jobs at once, and other workflows fill them, so a
 *   required check on slim waits behind them.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const workflow = name =>
  yaml.parse(
    fs.readFileSync(path.join(root, '.github/workflows', name), 'utf8'),
  );

const ci = workflow('ci.yml');

// The required contexts ci.yml reports, by job id. `review-required` comes
// from review-signal.yml and review-clear.yml; heavy-ci, which reads it,
// gates every build.
const REQUIRED_JOBS = ['build', 'test', 'docsite-test'];
// Every run waits on these before its other jobs start, or sweeps beside them.
const ADMISSION_JOBS = ['room', 'admission', 'superseded-runs'];
// The jobs that decide which suites and legs a run owes.
const SCOPE_JOBS = [
  'run-labels',
  'swizzle-proof-scope',
  'native-swift-runner',
  'react-native-runner',
  'a11y-dependent-audits-plan',
];

const MERGE_BACK_RUNNER =
  "${{ (github.event.pull_request.head.repo.full_name == github.repository && startsWith(github.head_ref, 'chore/merge-v') && endsWith(github.head_ref, '-to-main')) && '4-core-ubuntu' || 'ubuntu-latest' }}";
const RELEASE_DISPATCH_RUNNER =
  "${{ (github.event_name == 'workflow_dispatch' && inputs.operation == 'release-check' && github.triggering_actor != 'github-actions[bot]') && '4-core-ubuntu' || 'ubuntu-latest' }}";

/** The job ids a job needs, directly or through the jobs it needs. */
function behind(jobs, ids) {
  const found = new Set();
  const visit = id => {
    if (found.has(id)) {
      return;
    }
    expect(jobs[id], `job ${id}`).toBeDefined();
    found.add(id);
    for (const need of [].concat(jobs[id].needs ?? [])) {
      visit(need);
    }
  };
  ids.forEach(visit);
  return [...found].sort();
}

describe('required-context runners', () => {
  it('runs no job behind a required context, and no admission job, on ubuntu-slim', () => {
    const ids = behind(ci.jobs, [
      ...REQUIRED_JOBS,
      'heavy-ci',
      ...ADMISSION_JOBS,
    ]);
    const onSlim = ids.filter(id =>
      JSON.stringify(ci.jobs[id]['runs-on']).includes('ubuntu-slim'),
    );
    expect(onSlim).toEqual([]);
  });

  it("runs the required joins, admission and scope jobs on ubuntu-latest, and on 4-core-ubuntu only for this repository's release merge-back", () => {
    for (const id of [...REQUIRED_JOBS, ...ADMISSION_JOBS, ...SCOPE_JOBS]) {
      expect(ci.jobs[id]['runs-on'], id).toBe(MERGE_BACK_RUNNER);
    }
    // heavy-ci never runs on a merge-back branch, so it takes no paid branch.
    expect(ci.jobs['heavy-ci']['runs-on']).toBe('ubuntu-latest');
    expect(ci.jobs['heavy-ci'].if).toContain(
      "!startsWith(github.head_ref, 'chore/merge-v')",
    );
  });

  it('runs no job the release-check needs on ubuntu-slim', () => {
    const onSlim = behind(ci.jobs, ['release-check']).filter(id =>
      JSON.stringify(ci.jobs[id]['runs-on']).includes('ubuntu-slim'),
    );
    expect(onSlim).toEqual([]);
  });

  it('runs every writer of review-required on a standard runner', () => {
    // flag and spec-owner write it from review-signal.yml; review-anchor
    // starts review-clear.yml's clear, which writes it after a review.
    const signal = workflow('review-signal.yml').jobs;
    const clear = workflow('review-clear.yml').jobs.clear;
    expect(
      signal.flag.steps.some(step =>
        /review-required/.test(step.with?.script ?? ''),
      ),
    ).toBe(true);
    expect(
      clear.steps.some(step => /review-required/.test(step.with?.script ?? '')),
    ).toBe(true);
    for (const [id, job] of Object.entries({
      flag: signal.flag,
      'review-anchor': signal['review-anchor'],
      'spec-owner': signal['spec-owner'],
      clear,
    })) {
      expect(job['runs-on'], id).toBe('ubuntu-latest');
    }
  });

  it("runs the release-check's joins and the release re-check on 4-core-ubuntu for a person's release dispatch", () => {
    for (const id of [
      'release-authority',
      'pr-a11y',
      'a11y-contracts',
      'pr-rtl',
      'release-check',
    ]) {
      expect(ci.jobs[id]['runs-on'], id).toBe(RELEASE_DISPATCH_RUNNER);
    }
    for (const [id, job] of Object.entries(
      workflow('release-recheck.yml').jobs,
    )) {
      expect(job['runs-on'], id).toBe(
        "${{ github.triggering_actor != 'github-actions[bot]' && '4-core-ubuntu' || 'ubuntu-latest' }}",
      );
    }
  });
});
