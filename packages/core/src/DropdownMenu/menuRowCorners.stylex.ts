// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file menuRowCorners.stylex.ts
 * @input The menu's radius and padding variables
 * @output Exports menuRowCornerStyles: a menu row's radius, the menu's radius
 *   less the menu's padding, never below 0
 * @position Shared by DropdownMenu's item, checkbox item, radio item and
 *   sub-menu row (and so the context menu, which renders them)
 *
 * Menus are outside the container corner geometry. A row takes one radius
 * from the menu's one radius. A menu radius of different corners is not one
 * length, so the calculation is not valid and the row corners are square.
 */

import * as stylex from '@stylexjs/stylex';
import {spacingVars} from '../theme/tokens.stylex';

export const menuRowCornerStyles = stylex.create({
  root: {
    borderRadius: `max(0px, calc(var(--_dropdown-menu-radius, ${spacingVars['--spacing-2']}) - var(--_dropdown-menu-padding, ${spacingVars['--spacing-1']})))`,
  },
});
