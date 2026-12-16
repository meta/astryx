// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Contract: every workflow job runs on a standard GitHub-hosted runner.
 * @input Every workflow under .github/workflows
 * @output Each job's runner labels against the standard set
 * @position Node contract for the repository's Actions spend
 *
 * GitHub's standard hosted runners cost less than its larger runners:
 * `ubuntu-latest` has the same four vCPUs and 16 GB as the paid
 * `4-core-ubuntu`, and `ubuntu-24.04-arm` has four vCPUs. A short job on
 * `ubuntu-latest` still costs about three times one on `ubuntu-slim`. Paid
 * larger-runner labels billed every minute and exhausted the yearly Actions
 * budget, so a job may use one only with a measured need recorded in
 * PAID_ALLOWED below.
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import runnerLabels from './lib/runner-labels.cjs';
import {TIGHT_NODE_LEGS} from '../../scripts/vitest-node-legs.mjs';

const {STANDARD_RUNNERS, labelsOf} = runnerLabels;

const dir = path.resolve(import.meta.dirname, '../workflows');
const workflows = fs
  .readdirSync(dir)
  .filter(name => name.endsWith('.yml') || name.endsWith('.yaml'))
  .map(name => [
    name,
    yaml.parse(fs.readFileSync(path.join(dir, name), 'utf8')),
  ]);

/** Standard hosted runners: the set a job uses unless PAID_ALLOWED names it. */
const FREE = STANDARD_RUNNERS;

/**
 * `workflow/job` → why that job may use a paid larger runner. Only the release
 * path does: a dedicated pool keeps pull request load from starving a release
 * (release-check run 40603917516 on Oct 27 never got a 4-core runner behind
 * our own pull request shards).
 */
const RELEASE_POOL =
  'release path: a dedicated paid pool so PR load never starves a release';
const PAID_ALLOWED = {
  'release.yml/publish': RELEASE_POOL,
  'ci.yml/release-merge-back': `${RELEASE_POOL}; byte parity with the publisher`,
  'ci.yml/release-bump': RELEASE_POOL,
  // Release specs judge timing, and their budgets hold only on the release
  // check's runner. A slim plan job starts this job only when a pull request
  // changes a release spec or a module one imports.
  'ci.yml/release-specs':
    'the release check contract runner, for timing budgets; started only when a release spec is planned',
  'release-recheck.yml/recheck': `${RELEASE_POOL}; a re-check github-actions[bot] starts stays standard`,
  // ubuntu-slim runs only a few jobs at once (4 running, 58 queued at
  // 2026-12-15 19:05Z), so a required join waited 15 to 25 minutes. These
  // jobs take ubuntu-latest, and the paid pool only on a release merge-back
  // (required-context-runners.test.mjs).
  ...Object.fromEntries(
    [
      'room',
      'admission',
      'superseded-runs',
      'build',
      'test',
      'docsite-test',
      'run-labels',
      'swizzle-proof-scope',
      'native-swift-runner',
      'react-native-runner',
      'a11y-dependent-audits-plan',
    ].map(id => [
      `ci.yml/${id}`,
      `${RELEASE_POOL}: a required join, admission or scope job, on the paid pool only for this repository's chore/merge-v*-to-main head`,
    ]),
  ),
};
/** Jobs that use the paid pool only for a release-check a person dispatches. */
const RELEASE_CHECK_JOBS = [
  'build-storybook',
  'typecheck',
  'pr-a11y-shard',
  'pr-a11y-audit',
  'pr-a11y-guards',
  'pr-a11y-plan',
  'pr-a11y-specs',
  'a11y-contracts-shard',
  'visual-scout',
  'pr-visual',
  'pr-rtl-shard',
  'pr-rtl-merge',
  'release-authority',
  'pr-a11y',
  'a11y-contracts',
  'pr-rtl',
  'release-check',
];
const RELEASE_GATE =
  "github.event_name == 'workflow_dispatch' && inputs.operation == 'release-check' && github.triggering_actor != 'github-actions[bot]'";

describe('runner labels', () => {
  it('finds runner labels to check', () => {
    const all = workflows.flatMap(([, wf]) =>
      Object.values(wf.jobs ?? {}).flatMap(labelsOf),
    );
    expect(all.length).toBeGreaterThan(30);
  });

  it('fails closed on a runner it cannot resolve', () => {
    expect(labelsOf({'runs-on': '${{ vars.BIG_RUNNER }}'})).toEqual([
      '${{ vars.BIG_RUNNER }}',
    ]);
    expect(
      labelsOf({
        'runs-on':
          "${{ github.event_name == 'push' && 'linux-large' || 'ubuntu-latest' }}",
      }),
    ).toEqual(['linux-large', 'ubuntu-latest']);
    expect(
      labelsOf({'runs-on': "${{ vars.LARGE_RUNNER || 'ubuntu-latest' }}"}),
    ).toEqual(["${{ vars.LARGE_RUNNER || 'ubuntu-latest' }}"]);
    expect(
      labelsOf({
        'runs-on': '${{ matrix.os }}',
        strategy: {
          matrix: {
            os: ['ubuntu-latest'],
            include: '${{ fromJSON(needs.plan.outputs.extra) }}',
          },
        },
      }),
    ).toContain('${{ matrix.os }}');
    expect(
      labelsOf({
        'runs-on': '${{ matrix.os }}',
        strategy: {matrix: {include: [{os: '4-core-ubuntu'}]}},
      }),
    ).toEqual(['4-core-ubuntu']);
    expect(
      labelsOf({
        'runs-on': '${{ matrix.os }}',
        strategy: {matrix: '${{ fromJSON(needs.plan.outputs.matrix) }}'},
      }),
    ).toEqual(['${{ matrix.os }}']);
  });

  it.each(workflows)(
    '%s runs every job on a free standard runner',
    (name, wf) => {
      for (const [id, job] of Object.entries(wf.jobs ?? {})) {
        if (job.uses) continue; // a reusable workflow call names no runner
        const key = `${name}/${id}`;
        if (key in PAID_ALLOWED) continue;
        if (name === 'ci.yml' && RELEASE_CHECK_JOBS.includes(id)) continue;
        for (const label of labelsOf(job)) {
          expect(FREE.has(label), `${key} runs on ${label}`).toBe(true);
        }
      }
    },
  );

  it('puts a release-check job on the paid pool only for a dispatched release gate, keeping its architecture', () => {
    const ci = Object.fromEntries(workflows)['ci.yml'];
    for (const id of RELEASE_CHECK_JOBS) {
      const [paid, free] = labelsOf(ci.jobs[id]);
      expect(ci.jobs[id]['runs-on'], id).toBe(
        `\${{ (${RELEASE_GATE}) && '${paid}' || '${free}' }}`,
      );
      expect(FREE.has(free), id).toBe(true);
      expect(FREE.has(paid), id).toBe(false);
      expect(free.endsWith('-arm'), `${id} keeps its architecture`).toBe(
        paid.endsWith('-arm'),
      );
    }
  });

  it('keeps the release path on the paid pool', () => {
    const byName = Object.fromEntries(workflows);
    for (const key of Object.keys(PAID_ALLOWED)) {
      const [name, id] = key.split('/');
      expect(byName[name].jobs[id], key).toBeDefined();
      expect(FREE.has(labelsOf(byName[name].jobs[id])[0]), key).toBe(false);
    }
    // A merge-back branch runs on the stable publisher's runner (byte parity).
    expect(labelsOf(byName['ci.yml'].jobs['release-merge-back'])[0]).toBe(
      byName['release.yml'].jobs.publish['runs-on'],
    );
  });

  it('caps a pull request at two unit-test legs at a time, unless admission found room for more', () => {
    const ci = Object.fromEntries(workflows)['ci.yml'];
    expect(ci.jobs['test-ui'].strategy['max-parallel']).toBe(2);
    // test-node runs the width admission picks: two when CI is tight
    // (ci-admission.test.mjs), from room's Node leg plan.
    expect(
      ci.jobs.admission.steps.find(step => step.with?.['leg-widths']).with[
        'leg-widths'
      ],
    ).toBe(
      "${{ github.event_name == 'workflow_dispatch' && '{}' || needs.room.outputs.leg-widths }}",
    );
    expect(TIGHT_NODE_LEGS).toBe(2);
    expect(ci.jobs['test-node'].strategy['max-parallel']).toBe(
      "${{ fromJSON(needs.admission.outputs.widths)['test-node'] }}",
    );
  });
});
