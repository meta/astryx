// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input The Firefox engine check
 * @output The extra viewport-fit rule names and conditional fallback suffixes
 * @position Private geometry for layers that use an automatic far inline inset;
 *   imported only by useLayer.tsx and layerSlideRules.ts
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

// The default suffix is a space so other engines get no extra fallback.
// Remove these options with the auto insets in useLayer.tsx. The comment
// there states when.
export const viewportFitSuffix = stylex.defineVars({
  above: {
    default: ' ',
    '@supports (-moz-appearance: none)': `, ${viewportRuleNames.above[0]}, ${viewportRuleNames.above[1]}`,
  },
  below: {
    default: ' ',
    '@supports (-moz-appearance: none)': `, ${viewportRuleNames.below[0]}, ${viewportRuleNames.below[1]}`,
  },
  flipInline: {
    default: ' ',
    '@supports (-moz-appearance: none)': 'flip-inline',
  },
});
