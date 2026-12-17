// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input The visible zero baseline drawn by ChartAxis
 * @output A plot scope and a style that suppresses the duplicate grid guide
 * @position Private coordination between Chart, ChartAxis, and ChartGrid
 */

import * as stylex from '@stylexjs/stylex';

export const plotGridScope = stylex.defineMarker();
export const zeroBaselineProps = {
  'data-astryx-chart-zero-baseline': '',
} as const;

export const zeroBaselineStyles = stylex.create({
  guide: {
    display: {
      default: 'inline',
      [stylex.when.ancestor(
        ':has([data-astryx-chart-zero-baseline])',
        plotGridScope,
      )]: 'none',
    },
  },
});
