// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {renderMarkdown, summarizeRecords} from './report.mjs';

const FONT_FAILURE = {
  url: 'https://fonts.gstatic.com/s/figtree/v1/a.woff2',
  message: 'route.fetch: connect ECONNREFUSED',
};

const record = (arm, passed, failure = null, {lostFont = false} = {}) => ({
  task: 'counter',
  arm,
  rep: 1,
  status: 'graded',
  passed,
  failure,
  grade: {fontFailures: lostFont ? [FONT_FAILURE] : []},
});

describe('summarizeRecords', () => {
  const records = [
    record('astryx', true),
    record('astryx', true, null, {lostFont: true}),
    record('astryx', false, 'probe', {lostFont: true}),
    record('astryx', false, 'build'),
  ];

  it('counts every graded run in the pass rates, and the runs whose fonts did not load apart', () => {
    const summary = summarizeRecords(records, ['astryx'], ['counter'], 0);
    expect(summary.arms.astryx).toMatchObject({
      runs: 4,
      passes: 2,
      failures: {probe: 1, build: 1},
      fontLosses: 2,
    });
    expect(summary.tasks.counter.astryx).toEqual({passes: 2, runs: 4});
  });

  it('reports the runs whose fonts did not load beside the pass rates', () => {
    const summary = summarizeRecords(records, ['astryx'], ['counter'], 0);
    const markdown = renderMarkdown(
      {taskSet: 'pilot', model: 'm', reps: 3, budgetUsd: 1},
      summary,
    );
    expect(markdown).toContain('| astryx | 50% |');
    expect(markdown).toContain('astryx 2');
  });

  it('keeps the grades of runs whose fonts did not load', () => {
    const lostFonts = [
      record('astryx', true, null, {lostFont: true}),
      record('astryx', true, null, {lostFont: true}),
    ];
    const summary = summarizeRecords(lostFonts, ['astryx'], ['counter'], 0);
    expect(summary.arms.astryx).toMatchObject({
      runs: 2,
      passes: 2,
      rate: 1,
      fontLosses: 2,
    });
  });
});
