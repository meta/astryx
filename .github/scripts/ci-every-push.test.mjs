// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ci-every-push.test.mjs
 * Pins that every push runs the heavy suites whatever the review state
 * (spec:AST-030 FR20): `heavy-ci` decides no deferral, no job waits for one,
 * and no required check reports a "waiting for review" name. The review is the
 * review-required gate. The capacity protections stay: the per-author caps,
 * room and admission, the fork `ci:run` label, and their waiting names; and so
 * do the caps' exemptions for a release merge-back, a release-branch pull
 * request and a counted release-critical label.
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {HEAVY_RUNS, HEAVY_NOT_HELD} from './ci-pr-gate.mjs';

const workflowText = fs.readFileSync(
  path.resolve(import.meta.dirname, '../workflows/ci.yml'),
  'utf8',
);
const ci = yaml.parse(workflowText);
const heavyCi = ci.jobs['heavy-ci'];
const capsAction = fs.readFileSync(
  path.resolve(import.meta.dirname, '../actions/heavy-caps/action.yml'),
  'utf8',
);

describe('every push runs the heavy suites', () => {
  it('heavy-ci decides no deferral', () => {
    expect(heavyCi.outputs.deferred).toBeUndefined();
    expect(heavyCi.steps.map(step => step.id)).not.toContain('decide');
    expect(heavyCi.steps.map(step => step.id)).not.toContain('gate');
  });

  it('no job waits for a deferral, and no check reports "waiting for review"', () => {
    expect(workflowText).not.toContain('needs.heavy-ci.outputs.deferred');
    expect(workflowText).not.toContain('(waiting for review)');
    expect(workflowText).not.toContain('Heavy CI deferred');
    expect(HEAVY_RUNS).toBe('!cancelled()');
  });
});

describe('the capacity protections stay', () => {
  it('the per-author caps still hold a heavy job, under the held name', () => {
    expect(heavyCi.steps.map(step => step.id)).toContain('caps');
    for (const id of [
      'pr-interaction',
      'pr-interaction-webkit',
      'test-build',
    ]) {
      expect(ci.jobs[id].if).toContain(HEAVY_NOT_HELD);
    }
    expect(ci.jobs.test.name).toContain('test (held by the heavy-suite cap)');
  });

  it('a full CI, a superseded head and a fork without ci:run keep their waiting names', () => {
    for (const id of ['build', 'test', 'docsite-test']) {
      const {name} = ci.jobs[id];
      expect(name).toContain(`'${id} (CI is full)'`);
      expect(name).toContain(`'${id} (superseded head)'`);
      expect(name).toContain(`'${id} (waiting for the ci:run label)'`);
    }
  });

  it('a release merge-back, a release-branch pull request and a counted release-critical label are never capped', () => {
    expect(heavyCi.if).toContain(
      "!startsWith(github.head_ref, 'chore/merge-v')",
    );
    expect(heavyCi.if).toContain("github.base_ref == 'main'");
    expect(capsAction).toContain(
      "const RELEASE_CRITICAL = 'release-critical';",
    );
  });
});
