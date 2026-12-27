// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file menuRowSize.stylex.ts
 * @input Spacing design tokens
 * @output Exports menuRowSizeStyles: per-size block padding shared by every
 *   pointer menu row; and menuRowIndicatorFit: keeps a choice row's indicator
 *   inside the label's line and in a row icon's inline space
 * @position Shared by DropdownMenu's action, checkbox, radio, and sub-menu rows
 */

import * as stylex from '@stylexjs/stylex';
import {spacingVars} from '../theme/tokens.stylex';

export const menuRowSizeStyles = stylex.create({
  sm: {
    paddingBlock: spacingVars['--spacing-1'],
  },
  md: {
    paddingBlock: spacingVars['--spacing-1-5'],
  },
  lg: {
    paddingBlock: spacingVars['--spacing-2'],
  },
});

// A choice row's indicator is the 20px (sm) checkbox or radio indicator at
// every menu size (Indicator/CheckboxIndicator.tsx, Indicator/RadioIndicator.tsx).
// A negative block margin of half the difference to the label's line lets the
// indicator overhang that line, so the row stays as tall as an action row. A
// larger indicator from a theme still grows the row; it never overlaps the next
// one. A negative 2px inline margin on each side gives the indicator the inline
// space of a 16px row icon, so its label starts on the same edge as an icon
// row's. Under a coarse pointer the indicator sits at the row's end and does not
// overhang the row's padding.
export const menuRowIndicatorFit = stylex.create({
  indicator: {
    marginBlock: 'min(0px, calc((1lh - 20px) / 2))',
    marginInlineStart: {
      default: '-2px',
      '@media (pointer: coarse)': 'auto',
    },
    marginInlineEnd: {
      default: '-2px',
      '@media (pointer: coarse)': 0,
    },
  },
});
