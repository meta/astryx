// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ci-workspace-clear.test.mjs
 * @input .github/workflows/ci.yml and deploy.yml, aliases resolved
 * @output Contract for the steps that clear the workspace before a checkout
 *   retry: no later step in its job reads anything that an earlier step
 *   put in the workspace, because the clear removes it
 * @position Contract test beside ci-checkout-timeout.test.mjs, which owns the
 *   clear step's place, condition and script
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(import.meta.dirname, '../..');
const WORKFLOWS = ['ci.yml', 'deploy.yml'];
const CLEARS = new Set([
  "Clear the first try's folder",
  "Clear the second try's folder",
]);
const CLEAR = "Clear the first try's folder";
const WORKSPACE_CLEAR = 'bash -c "$CLEAR_FIRST_TRY" - . || true';

/**
 * Jobs that download an artifact into the workspace root before a workspace
 * clear. The file names of such a download are not in the workflow, so each
 * entry says why no step after the clear reads it.
 */
const ROOT_DOWNLOADS = {
  'pr-component-a11y-contracts': {
    artifact: 'pr-analysis',
    reason:
      'the touched-component and spec steps read it before the head checkout and its clear',
  },
};

/** A path written in the workspace, without `./` and a trailing slash; null when outside it. */
const inWorkspace = (/** @type {string} */ value) => {
  const trimmed = value
    .trim()
    .replace(/^\$\{\{\s*github\.workspace\s*\}\}\/?/, '')
    .replace(/^\.\//, '')
    .replace(/\/+$/, '');
  if (trimmed === '' || trimmed === '.') return '.';
  if (/^[/~]|\$\{\{|^\$/.test(trimmed)) return null;
  return trimmed;
};

/** The workspace paths a step writes: its `with.path` lines, for a step that creates them. */
const placedBy = (/** @type {any} */ step) => {
  const uses = String(step.uses ?? '');
  if (!step.with?.path || /upload-artifact/.test(uses)) return [];
  return String(step.with.path)
    .split('\n')
    .map(inWorkspace)
    .filter(value => value != null);
};

/** Every string a step can read a path from, with where it sits. */
const readsOf = (/** @type {any} */ step) => {
  const fields = [];
  for (const key of ['run', 'uses', 'working-directory', 'if'])
    if (step[key] != null) fields.push([key, String(step[key])]);
  for (const key of ['with', 'env'])
    for (const [name, value] of Object.entries(step[key] ?? {}))
      fields.push([`${key}.${name}`, String(value)]);
  return fields;
};

const escape = (/** @type {string} */ text) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whether `text` names `placed` as a path segment. */
const names = (/** @type {string} */ text, /** @type {string} */ placed) =>
  new RegExp(
    `(^|[\\s'"=:(,/{;|&<>\\[\\]])(\\./)?${escape(placed)}(?=$|[/\\s'"),};|&<>\\[\\]])`,
  ).test(text);

/**
 * The violations of one workflow: each later reference to a path that a
 * workspace clear removed, and each unlisted root download before a clear.
 */
const violations = (
  /** @type {string} */ file,
  /** @type {any} */ workflow,
  rootDownloads = ROOT_DOWNLOADS,
) =>
  Object.entries(workflow.jobs ?? {}).flatMap(([job, spec]) => {
    const steps = /** @type {any[]} */ (spec.steps ?? []);
    return steps.flatMap((clear, i) => {
      if (!CLEARS.has(clear.name) || clear.run !== WORKSPACE_CLEAR) return [];
      const where = `${file} ${job} step ${i + 1}`;
      const found = [];
      const lost = new Set();
      for (const step of steps.slice(0, i)) {
        const isDownload = /download-artifact/.test(String(step.uses ?? ''));
        if (isDownload && inWorkspace(String(step.with?.path ?? '.')) === '.') {
          const allowed = rootDownloads[job];
          if (allowed?.artifact !== step.with?.name)
            found.push(
              `${where}: ${step.name ?? step.uses} downloads into the workspace root before the clear`,
            );
          continue;
        }
        for (const placed of placedBy(step))
          if (placed !== '.') lost.add(placed);
      }
      for (const [k, step] of steps.slice(i + 1).entries()) {
        const own = new Set(placedBy(step));
        for (const placed of lost)
          for (const [field, text] of readsOf(step)) {
            if (field === 'with.path' && own.has(placed)) continue;
            if (names(text, placed))
              found.push(
                `${where}: step ${i + k + 2} (${step.name ?? step.uses}) reads ${placed} in ${field}, which the clear removed`,
              );
          }
        for (const placed of own) lost.delete(placed);
      }
      return found;
    });
  });

const load = (/** @type {string} */ file) =>
  yaml.parse(
    fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8'),
  );

/** A job: a scope checkout, the workspace's two tries with the clear, then `after`. */
const fixture = (/** @type {any[]} */ before, /** @type {any[]} */ after) => ({
  jobs: {
    fixture: {
      steps: [
        ...before,
        {id: 'checkout', uses: 'actions/checkout@v7'},
        {
          name: CLEAR,
          if: "steps.checkout.outcome == 'failure'",
          run: WORKSPACE_CLEAR,
        },
        {id: 'checkout_again', uses: 'actions/checkout@v7'},
        ...after,
      ],
    },
  },
});

const scope = {
  uses: 'actions/checkout@v7',
  with: {path: '.test-scope', 'sparse-checkout': '.github/actions/test-scope'},
};

describe('the workspace clear before a second checkout try', () => {
  it('fails a step after the clear that reads a folder from before it', () => {
    expect(
      violations(
        'fixture.yml',
        fixture([scope], [{uses: './.test-scope/.github/actions/test-scope'}]),
      ),
    ).toEqual([
      'fixture.yml fixture step 3: step 5 (./.test-scope/.github/actions/test-scope) reads .test-scope in uses, which the clear removed',
    ]);
  });

  it('fails a root download before the clear that no entry explains', () => {
    expect(
      violations(
        'fixture.yml',
        fixture(
          [
            {
              name: 'Download',
              uses: 'actions/download-artifact@v5',
              with: {name: 'x'},
            },
          ],
          [],
        ),
      ),
    ).toEqual([
      'fixture.yml fixture step 3: Download downloads into the workspace root before the clear',
    ]);
  });

  it('fails a step that names the folder next to a shell operator', () => {
    for (const run of [
      'cd .test-scope; ls',
      'ls .test-scope|wc -l',
      'test -d .test-scope&&echo y',
      'cat <.test-scope/f',
      '[[ -d .test-scope ]]',
    ])
      expect(
        violations('fixture.yml', fixture([scope], [{name: 'Read', run}])),
        run,
      ).toEqual([
        'fixture.yml fixture step 3: step 5 (Read) reads .test-scope in run, which the clear removed',
      ]);
  });

  it('allows a folder placed again after the clear', () => {
    expect(
      violations(
        'fixture.yml',
        fixture(
          [scope],
          [scope, {uses: './.test-scope/.github/actions/test-scope'}],
        ),
      ),
    ).toEqual([]);
  });

  it('finds a workspace clear in ci.yml and deploy.yml', () => {
    for (const file of WORKFLOWS) {
      const clears = Object.values(load(file).jobs).flatMap(
        (/** @type {any} */ job) =>
          (job.steps ?? []).filter(
            (/** @type {any} */ step) =>
              CLEARS.has(step.name) && step.run === WORKSPACE_CLEAR,
          ),
      );
      expect(clears.length, file).toBeGreaterThan(0);
    }
  });

  it('leaves no later step reading what the clear removed', () => {
    expect(WORKFLOWS.flatMap(file => violations(file, load(file)))).toEqual([]);
  });
});
