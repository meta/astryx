// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableVirtualization.release.receipt.ts
 * @input The checkout, the installed packages and timed samples
 * @output What both Table release proofs share: their receipt fields, the
 *   timing budgets and the timing gate
 * @position Imported by TableVirtualization.release.a11y.chromium.spec.ts and
 *   TableColumnVirtualization.release.a11y.chromium.spec.ts
 */
import {expect} from '@astryxdesign/a11y-spec/playwright';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {p95} from './TableVirtualization.release.timing';

/** The checked-out commit, or `unknown` outside a Git checkout. */
export function readHeadCommit(): string {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim();
  } catch {
    return 'unknown';
  }
}
/** The installed version of `name` that the fixture build resolves. */
export function readPackageVersion(name: string): string {
  for (const root of ['packages/core', '.']) {
    const file = path.resolve(root, 'node_modules', name, 'package.json');
    if (fs.existsSync(file)) {
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8')) as {
        version: string;
      };
      return manifest.version;
    }
  }
  return 'unresolved';
}
/**
 * Timing budgets for the release runner (4-core-ubuntu), with this proof alone
 * in its leg. They are the module record's PR5 targets: five isolated runs
 * there stay inside them, and worst-run-plus-25% is never looser.
 */
export const TIMING_BUDGETS = {
  rangeCommitP95Ms: 4,
  noopP95Ms: 2,
  frameWorkP95Ms: 16.7,
  missedFraction: 0.01,
  supportedIncrementP95Ms: 2,
  coldMountMaxMs: 250,
};
// Timing gates only on the release runner. Elsewhere the receipt reports it.
export const GATES_TIMING = process.env.ASTRYX_TABLE_TIMING_GATE === '1';
export function expectTiming(value: number, budget: number, label: string) {
  if (GATES_TIMING) {
    expect.soft(value, label).toBeLessThanOrEqual(budget);
  }
}
export function distribution(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    samples: sorted.length,
    p50: sorted[Math.ceil(sorted.length * 0.5) - 1],
    // An empty probe still writes its receipt (its p95 shows as null) and
    // fails on its count.
    p95: p95(sorted) ?? Number.NaN,
    max: sorted[sorted.length - 1],
  };
}
