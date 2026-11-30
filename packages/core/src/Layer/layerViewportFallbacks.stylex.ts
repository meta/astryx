// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input Firefox's inline inset support condition
 * @output The extra viewport-fit rule names and conditional fallback suffixes
 * @position Private geometry for layers that use an automatic far inline inset
 */

import * as stylex from '@stylexjs/stylex';

export const viewportRuleNames = {
  above: [
    '--astryx-layer-viewport-above',
    '--astryx-layer-viewport-above-slide',
  ],
  below: [
    '--astryx-layer-viewport-below',
    '--astryx-layer-viewport-below-slide',
  ],
} as const;

// Keep the placement list inline. The default suffix must be whitespace so
// it adds no extra option outside Firefox.
export const viewportFitSuffix = stylex.defineVars({
  above: {
    default: ' ',
    '@supports (-moz-appearance: none)': `, ${viewportRuleNames.above[0]}, ${viewportRuleNames.above[1]}`,
  },
  below: {
    default: ' ',
    '@supports (-moz-appearance: none)': `, ${viewportRuleNames.below[0]}, ${viewportRuleNames.below[1]}`,
  },
});
