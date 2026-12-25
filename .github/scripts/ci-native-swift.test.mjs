// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Routing contract for the native Swift packages.
 *
 * `test` requires test-native-swift. A runner must be picked before its job
 * starts, so native-swift-runner, a seconds-long job on ubuntu-latest
 * (4-core-ubuntu on a release merge-back), runs the same scope step as every
 * test job; test-native-swift takes macOS
 * only when native Swift changed, and otherwise passes on Linux without work.
 * It is the one job that exists only to decide scope, because only it picks a
 * runner.
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {ungated} from './ci-pr-gate.mjs';
import {withoutCheckoutRetries} from './lib/checkout-retries.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const ci = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
);
const runner = ci.jobs['native-swift-runner'];
const swift = ci.jobs['test-native-swift'];
const step = (job, name) =>
  job.steps.find(candidate => candidate.name === name);
const applies = "needs.native-swift-runner.outputs.applies == 'true'";
// The two conditions a Swift work step may take: in scope, or in scope and
// also after a failed step. Any other condition, such as always(), fails.
const scoped = new Set([applies, '${{ !cancelled() && ' + applies + ' }}']);

describe('native Swift routing', () => {
  it('runs the macOS build on a merge-queue entry, where there is no PR file list', () => {
    const scope = runner.steps.find(candidate => candidate.id === 'scope');
    const action = yaml.parse(
      fs.readFileSync(
        path.join(root, '.github/actions/test-scope/action.yml'),
        'utf8',
      ),
    );
    const outside =
      scope.with?.['outside-pull-request'] ??
      action.inputs['outside-pull-request'].default;
    expect(outside).toBe('run');
  });

  it('is joined by test', () => {
    expect(ci.jobs.test.needs).toContain('test-native-swift');
    expect(
      step(ci.jobs.test, 'Require expected test-owner outcomes').env,
    ).toMatchObject({
      TEST_NATIVE_SWIFT_RESULT: '${{ needs.test-native-swift.result }}',
    });
  });

  it('decides on Linux and asks for macOS only when Swift changed', () => {
    expect(runner['runs-on']).toBe(
      "${{ (github.event.pull_request.head.repo.full_name == github.repository && startsWith(github.head_ref, 'chore/merge-v') && endsWith(github.head_ref, '-to-main')) && '4-core-ubuntu' || 'ubuntu-latest' }}",
    );
    expect(runner.outputs.applies).toBe('${{ steps.scope.outputs.applies }}');
    expect(runner.steps.find(s => s.id === 'scope').uses).toBe(
      './.test-scope/.github/actions/test-scope',
    );
    expect(swift.needs).toEqual([
      'room',
      'admission',
      'heavy-ci',
      'native-swift-runner',
    ]);
    expect(swift['runs-on']).toBe(
      `\${{ ${applies} && 'macos-15' || 'ubuntu-latest' }}`,
    );
    // Behind the pull-request gate (spec:AST-030 FR17).
    expect(swift.if).toMatch(/^\$\{\{ \(github\.event_name != 'pull_request'/);
    expect(ungated(swift.if)).toBe(
      "!cancelled() && (github.event_name != 'workflow_dispatch' && always() && !cancelled())",
    );
  });

  it('fails closed when the runner cannot be decided', () => {
    expect(step(swift, 'Require a decided Swift runner').if).toBe(
      "needs.admission.outputs.go == 'true' && needs.native-swift-runner.result != 'success'",
    );
    for (const candidate of withoutCheckoutRetries(swift.steps)) {
      if (
        [
          'Stop when CI admission refused the run',
          'Require a decided Swift runner',
          'Skip Swift work outside its scope',
        ].includes(candidate.name)
      ) {
        continue;
      }
      expect(
        scoped.has(candidate.if),
        `${candidate.name ?? candidate.uses}: ${candidate.if}`,
      ).toBe(true);
    }
  });

  it('accepts no other condition for a Swift work step', () => {
    for (const other of [
      '${{ always() && ' + applies + ' }}',
      '${{ !cancelled() }}',
      'always()',
      undefined,
    ]) {
      expect(scoped.has(other), String(other)).toBe(false);
    }
  });

  it('fails a run CI admission turned away with that reason, not as a Swift failure', () => {
    const refused = step(swift, 'Stop when CI admission refused the run');
    expect(swift.steps[0]).toBe(refused);
    // Admission admits a run through `go`; a run room or admission stopped
    // gets none (spec:AST-030 FR7).
    expect(refused.if).toBe("needs.admission.outputs.go != 'true'");
    expect(refused.run).toContain(
      'CI admission refused this run (CI full); re-run all jobs.',
    );
    expect(refused.run).toContain('exit 1');
    // Each runs alone: a refused run gets one message, and a decided run
    // never gets the admission one.
    const evaluate = (condition, go, runner) =>
      Function(
        'needs',
        `return (${condition});`,
      )({
        admission: {outputs: {go}},
        'native-swift-runner': {result: runner},
      });
    const decided = step(swift, 'Require a decided Swift runner');
    const asJs = condition =>
      condition.replace(
        /needs\.native-swift-runner/g,
        "needs['native-swift-runner']",
      );
    // Not admitted: admission failed, skipped or stopped the run.
    expect(evaluate(asJs(refused.if), undefined, 'skipped')).toBe(true);
    expect(evaluate(asJs(decided.if), undefined, 'skipped')).toBe(false);
    expect(evaluate(asJs(refused.if), 'true', 'failure')).toBe(false);
    expect(evaluate(asJs(decided.if), 'true', 'failure')).toBe(true);
    expect(evaluate(asJs(decided.if), 'true', 'success')).toBe(false);
  });

  it('keeps its own steps in scope, so changing them runs them', () => {
    expect(step(swift, 'Build and test each native Swift package').run).toBe(
      'bash .github/scripts/native-swift.sh',
    );
    const pattern = new RegExp(
      runner.steps.find(s => s.id === 'scope').with.paths,
    );
    for (const touched of [
      '.github/scripts/native-swift.sh',
      'packages/native/apple/Package.swift',
      'packages/native/swift-ios-1/core/Button/AstryxButton.swift',
      '.github/actions/test-scope/action.yml',
    ]) {
      expect(pattern.test(touched), touched).toBe(true);
    }
    for (const untouched of [
      '.github/workflows/ci.yml',
      'packages/native/src/index.ts',
      'packages/core/src/Button/Button.tsx',
    ]) {
      expect(pattern.test(untouched), untouched).toBe(false);
    }
  });

  it('uploads the component screenshots named with the head SHA', () => {
    const dir = '${{ runner.temp }}/native-screenshots';
    expect(step(swift, 'Build and test each native Swift package').env).toEqual(
      {ASTRYX_SCREENSHOT_DIR: dir},
    );
    const upload = step(swift, 'Upload native component screenshots');
    // A failed test still uploads what it drew.
    expect(upload.if).toBe('${{ !cancelled() && ' + applies + ' }}');
    expect(upload.uses).toBe('actions/upload-artifact@v7');
    expect(upload.with).toMatchObject({
      name: 'native-screenshots-${{ github.event.pull_request.head.sha || github.event.merge_group.head_sha || github.sha }}',
      path: dir,
      // A re-run attempt reuses the name, so it must replace the artifact.
      overwrite: true,
      'compression-level': 0,
      'retention-days': 7,
    });
  });
});
