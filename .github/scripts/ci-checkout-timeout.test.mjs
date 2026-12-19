// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Each checkout step in ci.yml has its own time bound. A shallow checkout
 * stops after 5 minutes (4 in a job of 10 minutes) and is tried once more,
 * and the job stops with "checkout failed twice" when both tries failed, so a
 * fetch that hangs in the git service costs one retry instead of the job. A
 * checkout in a job capped at 8 minutes or less stops after 3 minutes, and a
 * full-history checkout after the bound its job names; neither has room for a
 * second try. The bounds are for the tool alone: they lower no test budget.
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {withoutReportGate} from './ci-pr-gate.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const ci = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
);

/** Every checkout step, named by its job and position. */
const checkouts = Object.entries(ci.jobs).flatMap(([job, spec]) =>
  /** @type {any} */ (spec.steps ?? [])
    .map((/** @type {any} */ step, /** @type {number} */ i) => ({
      job,
      where: `${job} step ${i + 1}${step.name ? ` (${step.name})` : ''}`,
      step,
    }))
    .filter((/** @type {any} */ {step}) =>
      String(step.uses ?? '').startsWith('actions/checkout@'),
    ),
);

// Full-history checkouts take longer: release-bump took up to 143 s in recent
// runs, and release-merge-back fetches the same history. release-authority
// keeps no step bound: the release lanes read its failure as a refused
// authority, while its job time already bounds a stalled checkout.
const BOUND = {'release-bump': 10, 'release-merge-back': 10};
const UNBOUNDED = new Set(['release-authority']);

/** A job whose own time is 8 minutes or less. */
const shortJob = (/** @type {string} */ job) => {
  const cap = ci.jobs[job]['timeout-minutes'];
  return typeof cap === 'number' && cap <= 8;
};

/** The bound of each try of a checkout that is tried twice in this job. */
const retryBound = (/** @type {string} */ job) => {
  const cap = ci.jobs[job]['timeout-minutes'];
  return typeof cap === 'number' && cap <= 10 ? Math.floor((cap - 1) / 2) : 5;
};

/** A step condition without its `${{ }}`: the second try and the stop carry it over. */
const unwrap = (/** @type {unknown} */ condition) =>
  condition == null
    ? ''
    : withoutReportGate(
        String(condition)
          .replace(/^\$\{\{\s*/, '')
          .replace(/\s*\}\}$/, ''),
      );

/** A checkout tried twice: neither a short job's nor a full-history one. */
const retried = (/** @type {string} */ job) =>
  !UNBOUNDED.has(job) && BOUND[job] === undefined && !shortJob(job);

describe('ci.yml checkout steps', () => {
  it('exist', () => {
    expect(checkouts.length).toBeGreaterThan(0);
  });

  it('each stop after their bound: 5 minutes a try, 3 in a short job, or the bound their job names', () => {
    const wrong = checkouts
      .filter(({job, step}) =>
        UNBOUNDED.has(job)
          ? step['timeout-minutes'] !== undefined
          : step['timeout-minutes'] !==
            (BOUND[job] ?? (shortJob(job) ? 3 : retryBound(job))),
      )
      .map(({where}) => where);
    expect(wrong).toEqual([]);
  });

  it('each stop before their job does', () => {
    const late = checkouts
      .filter(({job, step}) => {
        const cap = ci.jobs[job]['timeout-minutes'];
        return (
          typeof cap === 'number' &&
          step['timeout-minutes'] !== undefined &&
          step['timeout-minutes'] >= cap
        );
      })
      .map(({where}) => where);
    expect(late).toEqual([]);
  });

  it('each try once more after a failure, and the job stops when both failed', () => {
    const wrong = [];
    for (const [job, spec] of Object.entries(ci.jobs)) {
      if (!retried(job)) continue;
      const steps = /** @type {any[]} */ (spec.steps ?? []);
      steps.forEach((step, i) => {
        if (!String(step.uses ?? '').startsWith('actions/checkout@')) return;
        if (String(step.id ?? '').endsWith('_again')) return;
        const where = `${job} step ${i + 1}`;
        const again = steps[i + 1];
        const stop = steps[i + 2];
        const id = step.id;
        const ok =
          typeof id === 'string' &&
          step['continue-on-error'] === true &&
          again?.id === `${id}_again` &&
          again.uses === step.uses &&
          JSON.stringify(again.with) ===
            JSON.stringify(
              step.with?.path === '.ci-admission-primary'
                ? {...step.with, path: '.ci-admission-retry'}
                : step.with?.path === '.test-scope-primary'
                  ? {...step.with, path: '.test-scope-retry'}
                  : step.with,
            ) &&
          again['continue-on-error'] === true &&
          again['timeout-minutes'] === step['timeout-minutes'] &&
          unwrap(again.if).endsWith(
            `steps.${id}.outcome != 'success' && steps.${id}.outcome != 'skipped'`,
          ) &&
          String(again.if).includes(unwrap(step.if)) &&
          stop?.name === 'Stop when the checkout failed twice' &&
          unwrap(stop.if).endsWith(
            `steps.${id}.outcome != 'success' && steps.${id}.outcome != 'skipped' && steps.${id}_again.outcome != 'success'`,
          ) &&
          String(stop.if).includes(unwrap(step.if)) &&
          /checkout failed twice/.test(stop.run) &&
          /exit 1\s*$/.test(stop.run);
        if (!ok) wrong.push(where);
      });
    }
    expect(wrong).toEqual([]);
  });

  it('gives each admission checkout try its own folder and links the one that succeeded', () => {
    const deploy = yaml.parse(
      fs.readFileSync(path.join(root, '.github/workflows/deploy.yml'), 'utf8'),
    );
    const jobs = [
      ['room', ci.jobs.room, 'checkout_again'],
      ['admission', ci.jobs.admission, 'checkout_again'],
      ['main-commit', deploy.jobs['main-commit'], 'checkout-again'],
    ];
    for (const [name, job, againId] of jobs) {
      const steps = /** @type {any[]} */ (job.steps);
      const first = steps.find(step => step.id === 'checkout');
      const again = steps.find(step => step.id === againId);
      // No job shares a folder between its two tries.
      expect([first.with.path, again.with.path], name).toEqual([
        '.ci-admission-primary',
        '.ci-admission-retry',
      ]);
      const select = steps.find(
        step => step.name === 'Use the successful admission checkout',
      );
      expect(select.if, name).toBe(
        `steps.checkout.outcome == 'success' || steps.${againId}.outcome == 'success'`,
      );
      const choice =
        /^\$\{\{ steps\.checkout\.outcome == 'success' && '([^']+)' \|\| '([^']+)' \}\}$/.exec(
          select.env.CHECKOUT_PATH,
        );
      expect(choice, name).not.toBeNull();
      // Each try's outcome picks its own folder, and the link step resolves
      // the local action's path to that folder.
      for (const [firstOutcome, attempt] of [
        ['success', 'primary'],
        ['failure', 'retry'],
      ]) {
        const checkoutPath = firstOutcome === 'success' ? choice[1] : choice[2];
        expect(checkoutPath, name).toBe(`.ci-admission-${attempt}`);
        const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-admission-'));
        try {
          for (const source of ['primary', 'retry']) {
            const checkout = path.join(cwd, `.ci-admission-${source}`);
            fs.mkdirSync(checkout);
            fs.writeFileSync(path.join(checkout, 'marker'), source);
          }
          const result = spawnSync('bash', ['-ec', select.run], {
            cwd,
            env: {...process.env, CHECKOUT_PATH: checkoutPath},
            encoding: 'utf8',
          });
          expect(result.status, result.stderr).toBe(0);
          expect(
            fs.readFileSync(path.join(cwd, '.ci-admission/marker'), 'utf8'),
            name,
          ).toBe(attempt);
        } finally {
          fs.rmSync(cwd, {recursive: true, force: true});
        }
      }
    }
  });

  it('uses only the successful sparse checkout for the RTL shard scope action', () => {
    const steps = /** @type {any[]} */ (ci.jobs['pr-rtl-shard'].steps);
    const first = steps.find(step => step.id === 'checkout');
    const again = steps.find(step => step.id === 'checkout_again');
    expect(again.with.path, 'retry needs a fresh Git index').not.toBe(
      first.with.path,
    );

    const scope = steps.find(step => step.id === 'scope');
    const select = steps[steps.indexOf(scope) - 1];
    expect(select.if).toBe(
      "steps.checkout.outcome == 'success' || steps.checkout_again.outcome == 'success'",
    );
    expect(select.env.CHECKOUT_PATH).toBe(
      `\${{ steps.checkout.outcome == 'success' && '${first.with.path}' || '${again.with.path}' }}`,
    );

    for (const checkoutPath of [first.with.path, again.with.path]) {
      const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-rtl-scope-'));
      try {
        for (const folder of [first.with.path, again.with.path]) {
          const action = path.join(cwd, folder, '.github/actions/test-scope');
          fs.mkdirSync(action, {recursive: true});
          fs.writeFileSync(path.join(action, 'action.yml'), folder);
        }
        const result = spawnSync('bash', ['-ec', select.run], {
          cwd,
          env: {...process.env, CHECKOUT_PATH: checkoutPath},
          encoding: 'utf8',
        });
        expect(result.status, result.stderr).toBe(0);
        expect(
          fs.readFileSync(path.join(cwd, scope.uses, 'action.yml'), 'utf8'),
        ).toBe(checkoutPath);
      } finally {
        fs.rmSync(cwd, {recursive: true, force: true});
      }
    }
  });

  it('end both tries before their job does', () => {
    const late = checkouts
      .filter(({job, step}) => {
        const cap = ci.jobs[job]['timeout-minutes'];
        return (
          retried(job) &&
          typeof cap === 'number' &&
          2 * step['timeout-minutes'] >= cap
        );
      })
      .map(({where}) => where);
    expect(late).toEqual([]);
  });

  it('give every step id once in a job', () => {
    const dup = Object.entries(ci.jobs).flatMap(([job, spec]) => {
      const ids = /** @type {any[]} */ (spec.steps ?? [])
        .map(step => step.id)
        .filter(Boolean);
      return ids
        .filter((id, i) => ids.indexOf(id) !== i)
        .map(id => `${job}: ${id}`);
    });
    expect(dup).toEqual([]);
  });
});
