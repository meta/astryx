// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input A zero stroke drawn by ChartAxis and a zero guide drawn by ChartGrid
 * @output Shared stroke colors and suppression of the coincident grid guide
 * @position Private coordination inside a Chart plot
 */

import * as stylex from '@stylexjs/stylex';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';

export const plotGridScope = stylex.defineMarker();
export const zeroBaselineProps = {
  'data-astryx-chart-zero-baseline': '',
} as const;

export const zeroBaselineStyles = stylex.create({
  guideStroke: {stroke: colorVars['--color-border-emphasized']},
  mixedSignStroke: {stroke: dataVars['--color-data-neutral']},
  gridZero: {
    display: {
      default: 'inline',
      [stylex.when.ancestor(
        ':has([data-astryx-chart-zero-baseline])',
        plotGridScope,
      )]: 'none',
    },
  },
});
