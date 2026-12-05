// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Red means something needs fixing, not just waiting (spec:AST-030 FR33).
 *
 * @input  ci.yml, evaluated step by step as Actions would for each wait
 * @output proofs that a required context that only waits (CI full, a
 *   superseded head, heavy CI deferred) reports pending through a check run of
 *   its own name and never fails or passes as skipped; that its later steps
 *   skip while it waits; that the run that does the work settles the pending
 *   run with its own result; and that a defect still fails
 * @position Node contract for the waiting steps of the required jobs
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

// The required contexts ci.yml reports (spec:AST-030 FR7).
const REQUIRED = ['build', 'test', 'docsite-test'];

const WAITS = {
  full: 'CI is full: re-run all jobs or push later',
  superseded:
    "Superseded: this run's head is no longer the pull request's head; the run for the current head reports this check",
  deferred:
    'Waiting for review: heavy CI runs once the review app or an engineering owner approves this head and the spec gate passes',
};

const REPORT = 'Report the wait as pending';
const FAIL_FORK = 'Fail a wait outside a pull request from this repository';
const SETTLE = 'Settle a pending report of this check';

const step = (id, name) => ci.jobs[id].steps.find(item => item.name === name);

const pullRequest = ({fork = false} = {}) => ({
  event_name: 'pull_request',
  repository: 'meta/astryx',
  event: {
    pull_request: {
      draft: false,
      head: {repo: {full_name: fork ? 'someone/astryx' : 'meta/astryx'}},
      labels: fork ? [{name: 'ci:run'}] : [],
    },
  },
});

/** A step condition as Actions reads it, with `env`, `needs` and `steps`. */
function evaluate(condition, {github, needs, steps, env, failed}) {
  const expression = String(condition)
    .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
    .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]');
  const hasStatus = /\b(always|cancelled|failure|success)\(\)/.test(expression);
  const fallback = value => new Proxy(value, {get: (t, k) => t[k] ?? ''});
  return Boolean(
    Function(
      'github',
      'needs',
      'steps',
      'env',
      'always',
      'success',
      'failure',
      'cancelled',
      'contains',
      `return ${hasStatus ? '' : 'success() && '}(${expression});`,
    )(
      github,
      new Proxy(needs, {
        get: (t, k) => t[k] ?? {result: 'success', outputs: {}},
      }),
      new Proxy(steps, {get: (t, k) => t[k] ?? {outputs: {}}}),
      fallback(env),
      () => true,
      () => !failed,
      () => failed,
      () => false,
      (list, item) => list.includes(item),
    ),
  );
}

/**
 * Runs a required job's steps for one situation. Returns the steps that ran,
 * whether the job failed, and the wait it reported.
 */
function run(id, {github = pullRequest(), needs = {}, headNow = 'current'}) {
  const steps = {};
  const env = {};
  const ran = [];
  let failed = false;
  let reported = null;
  for (const item of ci.jobs[id].steps) {
    const condition = item.if ?? 'true';
    if (!evaluate(condition, {github, needs, steps, env, failed})) continue;
    ran.push(item.name);
    if (String(item.uses ?? '').startsWith('actions/checkout@'))
      steps[item.id] = {outcome: 'success', outputs: {}};
    if (item.uses?.endsWith('/actions/superseded-runs'))
      steps[item.id] = {
        outputs: {superseded: headNow === 'old' ? 'true' : 'false'},
      };
    const wait = /echo "CI_WAITING=([^"]*)" >> "\$GITHUB_ENV"/.exec(
      item.run ?? '',
    );
    if (wait) env.CI_WAITING = wait[1];
    if (item.with?.mode === 'report') reported = item.with;
    if (/\bexit 1\s*$/.test(item.run ?? '')) failed = true;
    if (
      /typecheck\.result }}" = failure/.test(item.run ?? '') &&
      needs.typecheck?.result === 'failure'
    )
      failed = true;
  }
  return {ran, failed, reported, env};
}

const deferredNeeds = {
  'heavy-ci': {result: 'success', outputs: {deferred: 'true'}},
};
const fullNeeds = {room: {result: 'success', outputs: {full: 'true'}}};

describe('a required context that waits (spec:AST-030 FR33)', () => {
  it.each([
    ['CI is full', {needs: fullNeeds}, WAITS.full],
    ['its head was superseded', {headNow: 'old'}, WAITS.superseded],
    ['heavy CI is deferred', {needs: deferredNeeds}, WAITS.deferred],
  ])(
    'reports pending with the reason when %s, and fails nothing',
    (_, situation, reason) => {
      for (const id of REQUIRED) {
        const result = run(id, situation);
        expect(result.failed, id).toBe(false);
        expect(result.reported, id).toMatchObject({
          mode: 'report',
          name: id,
          reason: '${{ env.CI_WAITING }}',
        });
        expect(result.env.CI_WAITING, id).toBe(reason);
        // Nothing after the report runs while it waits: no join, no settle.
        const after = result.ran.slice(result.ran.indexOf(REPORT) + 1);
        expect(after, id).toEqual([]);
      }
    },
  );

  it("still fails a fork's wait, whose token cannot report pending", () => {
    for (const id of REQUIRED) {
      const result = run(id, {
        github: pullRequest({fork: true}),
        needs: deferredNeeds,
      });
      expect(result.reported, id).toBe(null);
      expect(result.failed, id).toBe(true);
      expect(result.ran.at(-1), id).toBe(FAIL_FORK);
    }
  });

  it("settles from an action the job still has: test's root checkout removes the sparse one", () => {
    const settles = ci.jobs.test.steps.filter(item => item.name === SETTLE);
    expect(settles.map(item => item.uses)).toEqual([
      './.github/actions/waiting-check',
      './.superseded-runs/.github/actions/waiting-check',
    ]);
    // The root checkout comes before both, and exactly one settle runs.
    const names = ci.jobs.test.steps.map(item => item.name);
    expect(names.indexOf('Check out the repository')).toBeLessThan(
      names.indexOf(SETTLE),
    );
    expect(settles[0].if).toContain("steps.checkout_3.outcome == 'success'");
    // The sparse copy is there only when the root checkout never ran.
    expect(settles[1].if).toContain("steps.checkout_3.outcome == 'skipped'");
    for (const id of ['build', 'docsite-test']) {
      const only = ci.jobs[id].steps.filter(item => item.name === SETTLE);
      expect(
        only.map(item => item.uses),
        id,
      ).toEqual(['./.superseded-runs/.github/actions/waiting-check']);
      // Neither job checks the repository out at the workspace root.
      expect(
        ci.jobs[id].steps.some(
          item =>
            String(item.uses ?? '').startsWith('actions/checkout@') &&
            !item.with?.path,
        ),
        id,
      ).toBe(false);
    }
  });

  it('settles the pending run when the run does the work, with its own result', () => {
    for (const id of REQUIRED) {
      const result = run(id, {});
      expect(result.reported, id).toBe(null);
      expect(result.ran.at(-1), id).toBe(SETTLE);
      expect(step(id, SETTLE).with, id).toEqual({
        mode: 'settle',
        name: id,
        'job-status': '${{ job.status }}',
        'head-sha': '${{ github.event.pull_request.head.sha }}',
      });
      // A failed run settles too: its failure reaches the pending run as red.
      expect(step(id, SETTLE).if, id).toMatch(/^always\(\) && /);
    }
  });

  it('keeps a defect red: a failed typecheck on a deferred push fails build', () => {
    const result = run('build', {
      needs: {...deferredNeeds, typecheck: {result: 'failure', outputs: {}}},
    });
    expect(result.failed).toBe(true);
    expect(result.reported).toBe(null);
  });

  it("keeps the fork gate as it is: a fork's pull request without ci:run still fails", () => {
    for (const id of REQUIRED) {
      const gate = step(
        id,
        'Require a branch in this repository or the ci:run label',
      );
      expect(gate.run.trim().endsWith('exit 1'), id).toBe(true);
    }
  });

  it('never passes a wait as skipped or neutral: the pending run is in progress, newer than the job', () => {
    const action = yaml.parse(
      fs.readFileSync(
        path.resolve(
          import.meta.dirname,
          '../actions/waiting-check/action.yml',
        ),
        'utf8',
      ),
    );
    expect(action.runs.steps[0].env.WAITING_MODULE).toBe(
      '${{ github.action_path }}/../../scripts/lib/waiting-check.cjs',
    );
    for (const id of REQUIRED) {
      const job = ci.jobs[id];
      expect(job.permissions.checks, id).toBe('write');
      const checkout = step(id, 'Check out the superseded-runs action');
      expect(checkout.with['sparse-checkout'], id).toContain(
        '/.github/actions/waiting-check/',
      );
      expect(checkout.with['sparse-checkout'], id).toContain(
        '/.github/scripts/lib/waiting-check.cjs',
      );
      expect(step(id, REPORT).uses, id).toBe(
        './.superseded-runs/.github/actions/waiting-check',
      );
      for (const wait of [
        'Stop when CI is full',
        'Stop for a superseded head',
        'Heavy CI deferred',
      ])
        expect(step(id, wait).run, id).not.toMatch(/\bexit 1\s*$/);
    }
  });

  it('stops a run CI is full for without failing the stop itself', () => {
    const stop = step('ci-full', 'Stop, CI is full');
    expect(stop.run).toContain('gh run cancel "$GITHUB_RUN_ID"');
    expect(stop.run).not.toMatch(/\bexit 1\b/);
  });

  it('reports every required context pending through the waiting-check action before a full run cancels itself', () => {
    const job = ci.jobs['ci-full'];
    expect(job.permissions).toEqual({
      actions: 'write',
      checks: 'write',
      contents: 'read',
    });
    const names = job.steps.map(item => item.name);
    const checkout = step('ci-full', 'Check out the waiting-check action');
    const report = step('ci-full', 'Report the required contexts pending');
    expect(names.indexOf(checkout.name)).toBeLessThan(
      names.indexOf(report.name),
    );
    expect(names.indexOf(report.name)).toBeLessThan(
      names.indexOf('Stop, CI is full'),
    );
    // A fork's token cannot create check runs.
    expect(checkout.if).toBe(
      'github.event.pull_request.head.repo.full_name == github.repository',
    );
    expect(checkout.with['sparse-checkout']).toContain(
      '/.github/actions/waiting-check/',
    );
    expect(checkout.with['sparse-checkout']).toContain(
      '/.github/scripts/lib/waiting-check.cjs',
    );
    // A failed report still lets the run stop: a cancelled context never passes.
    expect(checkout['continue-on-error']).toBe(true);
    expect(report['continue-on-error']).toBe(true);
    expect(report.uses).toBe('./.waiting-check/.github/actions/waiting-check');
    expect(report.with).toMatchObject({
      mode: 'report',
      name: REQUIRED.join(','),
      reason: WAITS.full,
    });
  });

  it('lets one waiting-check call report several contexts', () => {
    const action = fs.readFileSync(
      path.resolve(import.meta.dirname, '../actions/waiting-check/action.yml'),
      'utf8',
    );
    expect(action).toContain(
      "process.env.WAITING_NAME.split(',').map(name => name.trim()).filter(Boolean)",
    );
  });

  it('never runs a required job after its run is cancelled: each one carries !cancelled()', () => {
    // A job whose condition is always() alone runs after the run's own cancel
    // and can pass, newer than the pending run. A job that carries !cancelled()
    // and has not started concludes cancelled, never skipped.
    for (const id of REQUIRED)
      expect(String(ci.jobs[id].if), id).toContain('!cancelled()');
  });

  it('records the deferral in every required job, so a failed-jobs re-run of build keeps the PR report line', () => {
    for (const id of REQUIRED) {
      const record = step(id, 'Record the deferral for the PR report');
      expect(record?.if, id).toBe("needs.heavy-ci.outputs.deferred == 'true'");
      const names = ci.jobs[id].steps.map(item => item.name);
      expect(names.indexOf(record.name), id).toBeLessThan(
        names.indexOf('Heavy CI deferred'),
      );
    }
  });
});
