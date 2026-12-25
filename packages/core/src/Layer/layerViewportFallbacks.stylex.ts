// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input The Firefox engine check and the old-Chromium engine check
 * @output The extra viewport-fit rule names, conditional fallback suffixes,
 *   and the flip tactics that open each fallback list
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

// Chromium 133 crashes the tab when it tries a flip tactic for an anchored
// layer. Named options alone do not crash. No CSS feature tells 133 from 134,
// so Chromium before 135 gets no flip tactics. Remove this when Chrome 134
// leaves the supported range.
export const layerFlipTactics = stylex.defineVars({
  standard: {
    default: 'flip-block, flip-inline, flip-block flip-inline,',
    '@supports (app-region: drag) and (not (appearance: base-select))': ' ',
  },
  clear: {
    default: 'flip-block,',
    '@supports (app-region: drag) and (not (appearance: base-select))': ' ',
  },
});
