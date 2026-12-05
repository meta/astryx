// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file menuRowSize.stylex.ts
 * @input Spacing design tokens
 * @output Exports menuRowSizeStyles: per-size block padding shared by every
 *   pointer menu row; and menuRowIndicatorFit: keeps a choice row's indicator
 *   inside the label's line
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

// The checkbox and radio indicators are 20px (sm) and 24px (md) square
// (Indicator/CheckboxIndicator.tsx, Indicator/RadioIndicator.tsx). A negative
// block margin of half the difference to the label's line keeps an indicator
// taller than that line from making its row taller than an action row. A
// larger indicator from a theme still grows the row; it never overlaps the
// next one.
export const menuRowIndicatorFit = stylex.create({
  sm: {marginBlock: 'min(0px, calc((1lh - 20px) / 2))'},
  md: {marginBlock: 'min(0px, calc((1lh - 24px) / 2))'},
});
