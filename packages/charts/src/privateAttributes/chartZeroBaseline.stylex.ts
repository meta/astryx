// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input The visible zero baseline drawn by ChartAxis
 * @output The zero-line color and styles to suppress duplicate grid guides
 * @position Private coordination between Chart, ChartAxis, and ChartGrid
 */

import * as stylex from '@stylexjs/stylex';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

export const plotGridScope = stylex.defineMarker();
export const zeroBaselineProps = {
  'data-astryx-chart-zero-baseline': '',
} as const;

export const zeroBaselineStyles = stylex.create({
  mixedSign: {stroke: dataVars['--color-data-neutral']},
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
