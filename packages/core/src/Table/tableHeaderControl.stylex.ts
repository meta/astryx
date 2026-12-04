// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableHeaderControl.stylex.ts
 * @input StyleX
 * @output tableHeaderControlStyles: the box of a control that sits beside a
 *   header cell's label
 * @position Used by the filtering and sortable plugins for the column filter
 *   trigger and the Sort button
 */

import * as stylex from '@stylexjs/stylex';

export const tableHeaderControlStyles = stylex.create({
  // The heading's line is 1.25rem, so a control of that height fits it at
  // every density and text size, and the row does not grow where the heading
  // fits beside it. Button's touch band grows the target under a coarse
  // pointer.
  tiny: {
    height: '1.25rem',
    flexShrink: 0,
  },
});
