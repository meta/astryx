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
  // A 20 px control fits the header's line at every density, so the row does
  // not grow where the heading fits beside it. Button's touch band grows the
  // target under a coarse pointer.
  tiny: {
    height: '20px',
    flexShrink: 0,
  },
});
