// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file menuRowSize.stylex.ts
 * @input Spacing design tokens
 * @output Exports menuRowSizeStyles: per-size block padding shared by every
 *   pointer menu row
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
