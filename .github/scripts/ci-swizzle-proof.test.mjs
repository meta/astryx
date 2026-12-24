// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ci-swizzle-proof.test.mjs
 * @input .github/workflows/ci.yml and the swizzle proof's slice files
 * @output Proof that the swizzle proof runs in its own required legs, one
 *   slice each under the Node legs' shard watchdog, exactly when its scope
 *   proves a target, and never inside the Node legs
 * @position Beside the other ci.yml shape tests
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const ci = yaml.parse(
  fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8'),
);
const SLICES = 'packages/cli/test/swizzle-proof';
const sliceFiles = fs
  .readdirSync(path.join(ROOT, SLICES))
  .filter(file => /^swizzle-proof\.\d+\.test\.mjs$/.test(file));

describe('the swizzle proof in CI', () => {
  it('runs one leg per slice file, each running its own file', () => {
    const job = ci.jobs['swizzle-proof'];
    expect(job.strategy.matrix.slice).toEqual(sliceFiles.map((_, i) => i + 1));
    expect(job.strategy['fail-fast']).toBe(false);
    const step = job.steps.find(
      step => step.name === 'Run this slice of the swizzle proof',
    );
    expect(step.run).toContain(
      `pnpm test:node "\${WATCHDOG[@]}" ${SLICES}/swizzle-proof.\${{ matrix.slice }}.test.mjs`,
    );
    // Its own job runs the slice: never the setting that leaves it out.
    expect(step.env?.VITEST_SWIZZLE_PROOF_OWN_JOB).toBeUndefined();
  });

  it('runs each slice under the shard watchdog, as the Node legs do, and checks its recorded time', () => {
    const slice = ci.jobs['swizzle-proof'].steps.find(
      step => step.name === 'Run this slice of the swizzle proof',
    );
    const node = ci.jobs['test-node'].steps.find(
      step => step.name === 'Run this shard of the Node tests',
    );
    // The same limit, counted the same way, and the same reporters.
    for (const line of node.run
      .split('\n')
      .filter(line =>
        /^(started=|VITEST_SHARD_WATCHDOG_SECONDS=|export |WATCHDOG=)/.test(
          line.trim(),
        ),
      ))
      expect(slice.run).toContain(line.trim());
    expect(ci.jobs['swizzle-proof']['timeout-minutes']).toBe(
      ci.jobs['test-node']['timeout-minutes'],
    );
    expect(slice.env.VITEST_SHARD_TIMES_FILE).toBe(
      node.env.VITEST_SHARD_TIMES_FILE,
    );
    const drift = ci.jobs['swizzle-proof'].steps.find(
      step => step.name === 'Check the recorded time of this slice',
    );
    expect(drift.run).toBe(
      'node .github/scripts/node-time-drift.mjs --times "$RUNNER_TEMP/node-file-times.json" --changed HEAD^1',
    );
    expect(drift.if).toContain("steps.slice.outcome != 'skipped'");
  });

  it('starts the legs exactly when the scope proves a target', () => {
    const job = ci.jobs['swizzle-proof'];
    expect(job.needs).toContain('swizzle-proof-scope');
    expect(job.if).toContain(
      "(needs.swizzle-proof-scope.outputs.mode == 'affected' || needs.swizzle-proof-scope.outputs.mode == 'all')",
    );
    const scope = ci.jobs['swizzle-proof-scope'];
    expect(scope.outputs.mode).toBe('${{ steps.proof.outputs.mode }}');
    const decide = scope.steps.find(step => step.id === 'proof');
    expect(decide.run).toContain(
      'node packages/cli/test/swizzle-proof/scope.mjs',
    );
    // Read before anything is installed: the scope job sets nothing up.
    expect(
      scope.steps.some(step => step.uses === './.github/actions/setup'),
    ).toBe(false);
  });

  it('proves the Core targets its own change reaches on every pull request, without a label (spec:AST-110/DEC-3)', () => {
    const scope = ci.jobs['swizzle-proof-scope'];
    expect(scope.needs).toContain('run-labels');
    const decide = scope.steps.find(step => step.id === 'proof');
    const coreOnly =
      "${{ github.event_name == 'pull_request' && needs.run-labels.outputs.swizzle != 'true' && 'core' || '' }}";
    // No opt-out: an unlabelled pull request reads the scope, Core only.
    expect(decide.env.OPTED_OUT).toBeUndefined();
    expect(decide.env.SWIZZLE_PROOF_PACKAGES).toBe(coreOnly);
    expect(decide.run).toContain(
      'node packages/cli/test/swizzle-proof/scope.mjs',
    );
    // It checks out the change to read it, whatever the labels.
    const checkout = scope.steps.find(
      step =>
        step.uses?.startsWith('actions/checkout') &&
        step.with?.['fetch-depth'] === 2,
    );
    expect(checkout.if).not.toContain('run-labels');
    // Each leg proves the same packages the scope read.
    const legs = ci.jobs['swizzle-proof'];
    expect(legs.needs).toContain('run-labels');
    const slice = legs.steps.find(step => step.id === 'slice');
    expect(slice.env.SWIZZLE_PROOF_PACKAGES).toBe(coreOnly);
  });

  it('counts the legs an unlabelled pull request starts in its admission, by the proof scope, and announces them', () => {
    const room = ci.jobs.room;
    const plan = room.steps.find(step => step.id === 'swizzle-legs');
    expect(plan.run).toBe('node .github/scripts/swizzle-legs.mjs');
    expect(plan.if).toContain(
      "!contains(github.event.pull_request.labels.*.name, 'ci:run-swizzle')",
    );
    expect(plan['continue-on-error']).toBe(true);
    // The sparse checkout brings the planner, the scope rule and the copy's modules.
    const sparse = room.steps.find(step => step.id === 'checkout').with[
      'sparse-checkout'
    ];
    expect(sparse).toContain('packages/cli/test/swizzle-proof');
    expect(sparse).toContain('packages/cli/api/swizzle');
    // A failed plan counts every leg.
    const legs =
      "${{ steps.swizzle-legs.outcome == 'failure' && '8' || steps.swizzle-legs.outputs.legs || '0' }}";
    expect(room.outputs['swizzle-legs']).toBe(legs);
    const wait = room.steps.find(
      step => step.name === 'Wait for room under the CI ceiling',
    );
    expect(wait.with['auto-legs']).toBe(legs);
    const admission = ci.jobs.admission.steps.find(
      step => step.name === 'Wait for room under the CI ceiling',
    );
    expect(admission.with['auto-legs']).toBe(
      "${{ needs.room.outputs.swizzle-legs || '0' }}",
    );
    // Other runs read the count from a step name (count.mjs SWIZZLE_STEP).
    const hold = room.steps.find(step =>
      step.name?.endsWith('more jobs for the swizzle proof'),
    );
    expect(hold.name).toBe(
      "Hold ${{ steps.swizzle-legs.outcome == 'failure' && '8' || steps.swizzle-legs.outputs.legs }} more jobs for the swizzle proof",
    );
    expect(ci.jobs['swizzle-proof'].strategy.matrix.slice).toHaveLength(8);
  });

  it('adds every leg to the admission of a run with the label, so the legs start together', () => {
    const job = ci.jobs['swizzle-proof'];
    expect(job.strategy['max-parallel']).toBeUndefined();
    const label = room =>
      JSON.parse(
        room.steps.find(
          step => step.name === 'Wait for room under the CI ceiling',
        ).with['label-legs'],
      );
    for (const id of ['room', 'admission'])
      expect(label(ci.jobs[id])['ci:run-swizzle'], id).toBe(
        job.strategy.matrix.slice.length,
      );
    // Room plans the Node legs alone: the proof's legs are no longer a
    // widening matrix beside them.
    const plan = ci.jobs.room.steps.find(step => step.id === 'node-legs');
    expect(plan.run).not.toContain('--other-widths');
  });

  it('is required by the test join, with the legs checked against the scope', () => {
    expect(ci.jobs.test.needs).toEqual(
      expect.arrayContaining(['swizzle-proof-scope', 'swizzle-proof']),
    );
    const join = ci.jobs.test.steps.find(
      step => step.name === 'Require expected test-owner outcomes',
    );
    expect(join.env).toMatchObject({
      SWIZZLE_PROOF_SCOPE_RESULT: '${{ needs.swizzle-proof-scope.result }}',
      SWIZZLE_PROOF_MODE: '${{ needs.swizzle-proof-scope.outputs.mode }}',
      SWIZZLE_PROOF_RESULT: '${{ needs.swizzle-proof.result }}',
    });
  });

  it('keeps the slices out of the Node legs', () => {
    const node = ci.jobs['test-node'].steps.find(
      step => step.name === 'Run this shard of the Node tests',
    );
    expect(node.env.VITEST_SWIZZLE_PROOF_OWN_JOB).toBe('1');
    // The Node project leaves the slices out under that switch, and keeps
    // them otherwise (a local run, Main's release re-check).
    const slicesListed = own =>
      execFileSync(
        process.execPath,
        [
          path.join(ROOT, 'node_modules/vitest/vitest.mjs'),
          'list',
          '--project',
          'node',
          '--filesOnly',
          SLICES,
        ],
        {
          cwd: ROOT,
          encoding: 'utf8',
          env: {...process.env, VITEST_SWIZZLE_PROOF_OWN_JOB: own},
        },
      )
        .split('\n')
        .filter(line => /swizzle-proof\.\d+\.test\.mjs/.test(line));
    expect(slicesListed('1')).toEqual([]);
    expect(slicesListed('')).toHaveLength(sliceFiles.length);
  }, 120_000);
});
