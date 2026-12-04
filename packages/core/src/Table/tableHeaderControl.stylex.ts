// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableHeaderControl.stylex.ts
 * @input StyleX
 * @output tableHeaderControlStyles: the box of a control that sits beside a
 *   header cell's label
 * @position Shared by the Table plugins that put a control in a header cell
 *   (the column filter trigger, the Sort button)
 */

import * as stylex from '@stylexjs/stylex';

export const tableHeaderControlStyles = stylex.create({
  // A 20 px icon-only Button, like the input clear button, fits inside the
  // header's line at every density, so the control does not grow the header
  // row. Under a coarse pointer, Button's shared touch band grows its target.
  tiny: {
    height: '20px',
    flexShrink: 0,
  },
});
