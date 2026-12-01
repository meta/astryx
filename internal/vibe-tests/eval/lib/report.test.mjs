// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {FONT_HOST_UNAVAILABLE} from './grade.mjs';
import {
  isEnvironmentFailure,
  renderMarkdown,
  summarizeRecords,
} from './report.mjs';

const record = (arm, passed, failure = null) => ({
  task: 'counter',
  arm,
  rep: 1,
  status: 'graded',
  passed,
  failure,
});

describe('isEnvironmentFailure', () => {
  it("names the grader's font failure and no product failure", () => {
    expect(isEnvironmentFailure(FONT_HOST_UNAVAILABLE)).toBe(true);
    for (const failure of [
      'probe',
      'page-error',
      'route',
      'browser',
      'typecheck',
      'build',
      null,
    ]) {
      expect(isEnvironmentFailure(failure)).toBe(false);
    }
  });
});

describe('summarizeRecords', () => {
  const records = [
    record('astryx', true),
    record('astryx', false, 'probe'),
    record('astryx', false, FONT_HOST_UNAVAILABLE),
  ];

  it('leaves environment failures out of the pass rates and counts them apart', () => {
    const summary = summarizeRecords(records, ['astryx'], ['counter'], 0);
    expect(summary.arms.astryx).toMatchObject({
      runs: 2,
      passes: 1,
      failures: {probe: 1},
      environmentFailures: {[FONT_HOST_UNAVAILABLE]: 1},
    });
    expect(summary.tasks.counter.astryx).toEqual({passes: 1, runs: 2});
  });

  it('reports environment failures apart from the failures of the generated UI', () => {
    const summary = summarizeRecords(records, ['astryx'], ['counter'], 0);
    const markdown = renderMarkdown(
      {taskSet: 'pilot', model: 'm', reps: 3, budgetUsd: 1},
      summary,
    );
    expect(markdown).toContain('| astryx | 50% |');
    expect(markdown).toContain(
      'Environment failures, not failures of the generated UI and not in the pass rates: astryx font (environment: font host unavailable) 1. See records.',
    );
  });

  it('gives no pass rate to an arm whose every run failed because of its environment', () => {
    const failedFonts = [
      record('astryx', false, FONT_HOST_UNAVAILABLE),
      record('astryx', false, FONT_HOST_UNAVAILABLE),
    ];
    const summary = summarizeRecords(failedFonts, ['astryx'], ['counter'], 0);
    expect(summary.arms.astryx).toMatchObject({
      runs: 0,
      passes: 0,
      rate: null,
      environmentFailures: {[FONT_HOST_UNAVAILABLE]: 2},
    });
    const markdown = renderMarkdown(
      {taskSet: 'pilot', model: 'm', reps: 3, budgetUsd: 1},
      summary,
    );
    expect(markdown).toContain('| astryx | n/a | n/a | 0/0 |');
    expect(markdown).toContain(
      'not in the pass rates: astryx font (environment: font host unavailable) 2. See records.',
    );
  });
});
