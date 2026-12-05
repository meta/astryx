// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file inheritedPaddingEnd.stylex.ts
 * @input Uses @stylexjs/stylex
 * @output inheritedPaddingEndStyles: the container padding a padded Stack or
 *   Center ends for its descendants, one style per edge
 * @position Internal to Core: Stack and Center use it. Not a published subpath.
 */

import * as stylex from '@stylexjs/stylex';

/**
 * A padded Stack or Center does not publish its padding. On each edge it pads,
 * it ends the container padding its descendants inherit, so a descendant that
 * bleeds stops at its content edge instead of pulling by an outer host's
 * padding.
 */
export const inheritedPaddingEndStyles = stylex.create({
  inlineStart: {'--container-padding-inline-start': '0px'},
  inlineEnd: {'--container-padding-inline-end': '0px'},
  blockStart: {'--container-padding-block-start': '0px'},
  blockEnd: {'--container-padding-block-end': '0px'},
});
