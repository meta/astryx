// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ci-pending-not-red.test.mjs
 * @input ci.yml and lint.yml, and the heavy turn's deferral reader
 * @output Tests that a required context never fails, and never passes, for a
 *   run that did not run its suites: a fork waiting for its ci:run label, a
 *   full CI, a superseded head and a push the heavy-suite cap holds report
 *   under another name and end without a failing step, so the required context stays
 *   expected; a run that runs its suites reports the required name, and a
 *   suite that failed still fails it (spec:AST-030 FR7, FR16, FR17, FR20)
 * @position Workflow contract test, beside ci-heavy-deferral.test.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {deferred} from './lib/heavy-turn.mjs';

const read = name =>
  yaml.parse(
    fs.readFileSync(
      path.resolve(import.meta.dirname, '../workflows', name),
      'utf8',
    ),
  );
const ci = read('ci.yml');
const lint = read('lint.yml');

/** The required contexts and the workflow job that reports each one. */
const REQUIRED = [
  ['build', ci.jobs.build],
  ['test', ci.jobs.test],
  ['docsite-test', ci.jobs['docsite-test']],
  ['lint', lint.jobs.lint],
];

function github({fork = false, labels = [], base = 'main'} = {}) {
  return {
    event_name: 'pull_request',
    repository: 'meta/astryx',
    run_attempt: '1',
    base_ref: base,
    head_ref: 'fix/thing',
    run_id: '1',
    event: {
      action: 'synchronize',
      pull_request: {
        draft: false,
        head: {
          sha: 'abc',
          repo: {full_name: fork ? 'someone/astryx' : 'meta/astryx'},
        },
        labels: labels.map(name => ({name})),
      },
    },
  };
}

/**
 * An expression's value as Actions computes it. `needs` maps a job id to
 * `{result, outputs}`; a missing job succeeded with no outputs.
 */
function value(expression, {github, needs = {}, env = {}, steps = {}}) {
  const source = String(expression)
    .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
    .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]')
    // An Actions string writes an apostrophe as two quotes.
    .replace(/(?<=\w)''(?=\w)/g, "\\'");
  const all = new Proxy(needs, {
    get: (target, key) => target[key] ?? {result: 'success', outputs: {}},
  });
  const stepsProxy = new Proxy(steps, {
    get: (target, key) =>
      target[key] ?? {outcome: 'success', conclusion: 'success', outputs: {}},
  });
  return Function(
    'github',
    'needs',
    'env',
    'steps',
    'always',
    'cancelled',
    'success',
    'failure',
    'startsWith',
    'endsWith',
    'contains',
    'format',
    `return (${source});`,
  )(
    github,
    all,
    env,
    stepsProxy,
    () => true,
    () => false,
    () => Object.values(needs).every(need => need.result === 'success'),
    () => Object.values(needs).some(need => need.result === 'failure'),
    (text, prefix) => String(text ?? '').startsWith(prefix),
    (text, suffix) => String(text ?? '').endsWith(suffix),
    (list, item) => [].concat(list ?? []).includes(item),
    (template, ...args) =>
      template.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)] ?? '')),
  );
}

/** A value that may be a plain string or one `${{ }}` expression. */
function resolve(text, context) {
  const raw = String(text ?? '');
  return /^\$\{\{[\s\S]*\}\}$/.test(raw.trim())
    ? value(raw.trim(), context)
    : raw;
}

/** The job's own env, resolved. */
function jobEnv(job, context) {
  return Object.fromEntries(
    Object.entries(job.env ?? {}).map(([key, text]) => [
      key,
      String(resolve(text, context) ?? ''),
    ]),
  );
}

/** The steps that run for the context, in order. */
function runningSteps(job, context) {
  const env = jobEnv(job, context);
  return job.steps.filter(step => {
    if (step.if == null) return true;
    const condition = String(step.if);
    const hasStatus = /\b(always|cancelled|failure|success)\(\)/.test(
      condition,
    );
    return Boolean(value(condition, {...context, env})) || (hasStatus && false);
  });
}

/**
 * Every need the job names, succeeded, with these results and outputs. A
 * succeeded admission admits the run.
 */
function needsFor(job, overrides = {}) {
  return Object.fromEntries(
    [job.needs ?? []].flat().map(id => [
      id,
      overrides[id] ?? {
        result: 'success',
        outputs: id === 'admission' ? {go: 'true'} : {},
      },
    ]),
  );
}

const NOT_RUN = {
  'a fork waiting for its ci:run label': {
    github: github({fork: true}),
    needs: {
      room: {result: 'skipped', outputs: {}},
      admission: {result: 'skipped', outputs: {}},
      'heavy-ci': {result: 'skipped', outputs: {}},
    },
  },
  'a full CI at room': {
    github: github(),
    needs: {room: {result: 'success', outputs: {full: 'true'}}},
  },
  'a full CI at admission': {
    github: github(),
    needs: {admission: {result: 'success', outputs: {full: 'true'}}},
  },
  "room's superseded head": {
    github: github(),
    needs: {room: {result: 'success', outputs: {superseded: 'true'}}},
  },
  'a push the heavy-suite cap holds': {
    github: github(),
    needs: {
      'heavy-ci': {
        result: 'success',
        outputs: {
          deferred: 'false',
          held: 'true',
          held_reason: 'Daily heavy-run cap reached.',
        },
      },
    },
    only: ['test'],
  },
};

describe('required contexts for a run that did not run its suites (Cindy, 2026-12-16)', () => {
  for (const [context, job] of REQUIRED) {
    for (const [why, setup] of Object.entries(NOT_RUN)) {
      if (context === 'lint' && why !== 'a fork waiting for its ci:run label')
        continue;
      if (setup.only && !setup.only.includes(context)) continue;
      it(`${context}: ${why} reports under another name and runs no step that fails`, () => {
        const input = {github: setup.github, needs: needsFor(job, setup.needs)};
        const name = String(resolve(job.name ?? context, input));
        expect(name).not.toBe(context);
        expect(name.startsWith(`${context} (`)).toBe(true);
        const failing = runningSteps(job, input).filter(step =>
          /\bexit 1\b/.test(String(step.run ?? '')),
        );
        expect(failing.map(step => step.name)).toEqual([]);
        // Nor does it run the join that would read the suites.
        const names = runningSteps(job, input).map(step => step.name);
        expect(names).not.toContain('Assert parallel builds succeeded');
        expect(names).not.toContain('Require expected test-owner outcomes');
        expect(names).not.toContain(
          'Require the docsite build and its browser contracts',
        );
      });
    }

    it(`${context}: a run that runs its suites reports the required name`, () => {
      const input = {
        github: github(),
        needs: needsFor(job, {
          'heavy-ci': {result: 'success', outputs: {deferred: 'false'}},
        }),
      };
      expect(resolve(job.name ?? context, input)).toBe(context);
    });
  }

  it.each([
    ['build', 'build-storybook', 'Assert parallel builds succeeded'],
    ['test', 'test-ui', 'Require expected test-owner outcomes'],
    [
      'docsite-test',
      'docsite-build',
      'Require the docsite build and its browser contracts',
    ],
  ])(
    '%s: a suite that failed still fails the required context',
    (context, suite, join) => {
      const job = ci.jobs[context];
      const input = {
        github: github(),
        needs: needsFor(job, {
          'heavy-ci': {result: 'success', outputs: {deferred: 'false'}},
          [suite]: {result: 'failure', outputs: {}},
        }),
      };
      expect(resolve(job.name ?? context, input)).toBe(context);
      // The join reads each suite's result and fails on a failed one.
      expect(runningSteps(job, input).map(step => step.name)).toContain(join);
    },
  );

  it('reports docsite-test by its own name on a release-branch pull request, which builds no docsite', () => {
    const job = ci.jobs['docsite-test'];
    const input = {
      github: github({base: 'release/v0.7'}),
      needs: needsFor(job, {
        'heavy-ci': {result: 'skipped', outputs: {}},
        'docsite-build': {result: 'skipped', outputs: {}},
        'docsite-browser': {result: 'skipped', outputs: {}},
      }),
    };
    // A job its `if:` skips reports its `name:` expression unexpanded, so
    // the job must start.
    expect(Boolean(value(job.if, input))).toBe(true);
    expect(resolve(job.name, input)).toBe('docsite-test');
    const names = runningSteps(job, input).map(step => step.name);
    expect(names).toContain('Not run: a release-branch pull request');
    expect(names).not.toContain(
      'Require the docsite build and its browser contracts',
    );
  });

  it('fails only on an old head, which the pull request no longer shows, when a later push superseded it mid-run', () => {
    for (const [context, job] of REQUIRED.slice(0, 3)) {
      const step = job.steps.find(
        item => item.name === 'Stop for a superseded head',
      );
      expect(step, context).toBeDefined();
      expect(step.if, context).toBe(
        "env.WITHHELD == '' && steps.head.outputs.superseded == 'true'",
      );
      expect(step.run, context).toMatch(/\bexit 1\s*$/);
      // No required context's job may cancel the run.
      expect(job.permissions?.actions, context).toBeUndefined();
    }
  });

  it('skips the capped heavy jobs, never failing them, when the heavy-suite cap holds the run', () => {
    const held = {
      'heavy-ci': {
        result: 'success',
        outputs: {deferred: 'false', held: 'true', held_reason: 'Queued.'},
      },
    };
    for (const id of [
      'pr-interaction',
      'pr-interaction-webkit',
      'test-build',
    ]) {
      const job = ci.jobs[id];
      expect(
        value(job.if, {github: github(), needs: needsFor(job, held)}),
        id,
      ).toBe(false);
      expect(
        value(job.if, {
          github: github(),
          needs: needsFor(job, {
            'heavy-ci': {result: 'success', outputs: {deferred: 'false'}},
          }),
        }),
        id,
      ).toBe(true);
      // No capped job runs the caps itself.
      expect(
        job.steps.some(step => step.name === 'Per-author heavy-suite caps'),
        id,
      ).toBe(false);
      // Nor reads the author's runs.
      expect(job.permissions?.actions, id).toBeUndefined();
    }
    // heavy-ci runs the caps once a run, and passes the hold on.
    const heavy = ci.jobs['heavy-ci'];
    expect(heavy.outputs.held).toBe('${{ steps.caps.outputs.held }}');
    expect(heavy.outputs.held_reason).toBe('${{ steps.caps.outputs.reason }}');
    const caps = heavy.steps.find(step => step.id === 'caps');
    expect(caps.uses).toBe('./.test-scope/.github/actions/heavy-caps');
    // A release merge-back is never capped: heavy-ci skips it.
    expect(String(heavy.if)).toContain(
      "!startsWith(github.head_ref, 'chore/merge-v')",
    );
    // The caps hold only a run whose change runs a heavy suite.
    const holdsFor = scope =>
      Boolean(
        value(caps.if, {
          github: github(),
          steps: {
            decide: {outputs: {deferred: 'false'}},
            scope: {outputs: scope},
          },
        }),
      );
    expect(holdsFor({})).toBe(true);
    for (const lane of [
      'spec_only',
      'lab_only',
      'docsite_only',
      'tooling_only',
      'rn_only',
    ])
      expect(holdsFor({[lane]: 'true'}), lane).toBe(false);
    // build and docsite-test run no capped job, so the hold leaves them.
    for (const id of ['build', 'docsite-test'])
      expect(String(ci.jobs[id].name), id).not.toContain('held');
  });

  it('reads a deferred run from its notice step, which succeeds', () => {
    const jobs = [
      {
        steps: [
          {
            name: 'Require a branch in this repository or the ci:run label',
            conclusion: 'skipped',
          },
          {name: 'Heavy CI deferred', conclusion: 'success'},
        ],
      },
    ];
    expect(deferred(jobs)).toBe(true);
    expect(
      deferred([{steps: [{name: 'Heavy CI deferred', conclusion: 'skipped'}]}]),
    ).toBe(false);
  });
});
