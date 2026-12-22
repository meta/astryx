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
  // A 1.25rem control fits within the heading's line at every density, at the
  // default text size and larger. There the row does not grow where the
  // heading fits beside it. At a smaller reader text size the box can hold the
  // row taller than the heading alone.
  // Button's touch band grows the target under a coarse pointer.
  tiny: {
    height: '1.25rem',
    minHeight: '1.25rem',
    flexShrink: 0,
  },
});
