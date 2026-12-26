// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Contract tests for repo-checks: the repository checks a pull
 * request's first UI leg ran before its tests now run in a job of their own,
 * in the UI tests' scope, and the `test` join requires it, so every test-ui
 * leg runs only tests (spec:AST-030 FR22).
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const ci = yaml.parse(
  fs.readFileSync(
    path.resolve(import.meta.dirname, '../workflows/ci.yml'),
    'utf8',
  ),
);
const job = ci.jobs['repo-checks'];
const testUi = ci.jobs['test-ui'];
const step = (owner, name) => owner.steps.find(each => each.name === name);

const UI_SCOPE =
  "steps.scope.outputs.docsite_only != 'true' && steps.scope.outputs.spec_only != 'true' && steps.scope.outputs.tooling_only != 'true'";
const CHECKS = {
  'Check knowledge schema history':
    'node scripts/check-knowledge.mjs --base "${{ github.event.pull_request.base.sha }}"',
  'Check copyright headers': './scripts/add-copyright.sh --check',
  'Check package.json exports are in sync':
    'node scripts/sync-exports.js --check',
  'Verify the published CLI ./api type surface':
    'node .github/scripts/cli-api-types-verify.mjs',
  'Check token docs are in sync':
    'node scripts/generate-token-docs.mjs --check',
  'Check lab readiness manifest is current': 'pnpm lab:readiness:check',
};

describe('repo-checks', () => {
  it('runs every repository check, in the UI tests’ scope, with no leg condition', () => {
    for (const [name, command] of Object.entries(CHECKS)) {
      const check = step(job, name);
      expect(check, name).toBeDefined();
      expect(check.run, name).toContain(command);
      const condition = String(check.if).replace(/\s+/g, ' ').trim();
      expect(condition, name).not.toContain('matrix.shard');
      expect(condition.endsWith(UI_SCOPE), name).toBe(true);
    }
    // The schema history compares a pull request with its base.
    expect(step(job, 'Check knowledge schema history').if).toContain(
      "github.event_name == 'pull_request'",
    );
    // It installs before the checks, in the same scope.
    const setup = job.steps.findIndex(
      each => each.uses === './.github/actions/setup',
    );
    expect(setup).toBeGreaterThan(-1);
    expect(job.steps[setup].if).toBe(UI_SCOPE);
    for (const name of Object.keys(CHECKS))
      expect(job.steps.indexOf(step(job, name))).toBeGreaterThan(setup);
  });

  it('starts when the UI tests start, behind the same admission', () => {
    expect(job.if).toBe(testUi.if);
    // The legs also wait for ui-test-list, which starts beside this job.
    expect(job.needs).toEqual(
      testUi.needs.filter(need => need !== 'ui-test-list'),
    );
    expect(job.needs).toEqual(ci.jobs['ui-test-list'].needs);
    expect(job.strategy).toBeUndefined();
    expect(job['timeout-minutes']).toBeLessThanOrEqual(15);
  });

  it('leaves every test-ui leg only its tests (and leg 1 the isolated benchmark)', () => {
    for (const name of Object.keys(CHECKS))
      expect(step(testUi, name), name).toBeUndefined();
    // Leg 1 keeps a spec-only change's record readers (tests) and the
    // isolated benchmark, which the first leg's reserve books.
    const legOne = testUi.steps
      .filter(each => String(each.if ?? '').includes('matrix.shard == 1'))
      .map(each => each.name);
    // The third try and the stop follow from the second try's outcome, so
    // they carry no leg condition of their own.
    expect(legOne).toEqual([
      'Check out the change for the tests that read its records',
      'Check out the change for the tests that read its records (second try)',
      'List the tests that read a changed record',
      'Run the isolated Markdown benchmark',
    ]);
  });

  it('is required: the test join waits for it and fails unless it succeeded', () => {
    const join = ci.jobs.test;
    expect(join.needs).toContain('repo-checks');
    const owners = join.steps.find(
      each => each.name === 'Require expected test-owner outcomes',
    );
    expect(owners.env.REPO_CHECKS_RESULT).toBe(
      '${{ needs.repo-checks.result }}',
    );
    expect(owners.run).toBe('node .github/scripts/ci-test-join.mjs');
    expect(
      fs.readFileSync(
        path.resolve(import.meta.dirname, 'ci-test-join.mjs'),
        'utf8',
      ),
    ).toContain("['repo-checks', process.env.REPO_CHECKS_RESULT]");
  });
});
