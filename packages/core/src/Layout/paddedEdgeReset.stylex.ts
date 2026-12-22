// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file paddedEdgeReset.stylex.ts
 * @input Uses @stylexjs/stylex
 * @output paddedEdgeReset: per edge, ends the container padding a padded
 *   Stack or Center passes down
 * @position Layout utility for Stack and Center, beside overlayPaddingReset.
 *   Stack and Center publish no container padding of their own.
 */

import * as stylex from '@stylexjs/stylex';

/**
 * A padded edge of a Stack or Center ends the container padding its
 * descendants inherit. Each value becomes `initial`, so every reader falls
 * through to its own default, as outside any container: a full-bleed Divider
 * or Table escapes nothing, a Table's edge cells take their density padding,
 * and a Layout's regions take their own outer padding.
 */
export const paddedEdgeReset = stylex.create({
  inlineStart: {
    '--container-padding-inline-start': 'initial',
    '--layout-padding-outer-x': 'initial',
  },
  inlineEnd: {
    '--container-padding-inline-end': 'initial',
    '--layout-padding-outer-x': 'initial',
  },
  blockStart: {
    '--container-padding-block-start': 'initial',
    '--layout-padding-outer-y': 'initial',
  },
  blockEnd: {
    '--container-padding-block-end': 'initial',
    '--layout-padding-outer-y': 'initial',
  },
});
