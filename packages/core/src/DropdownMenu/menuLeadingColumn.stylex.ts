// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file menuLeadingColumn.stylex.ts
 * @input The menu container and its non-choice rows
 * @output Exports menuLeadingColumnStyles: menu container and row styles that
 *   align icon-row labels with choice-row labels in the same menu level
 * @position Shared by DropdownMenu, DropdownMenuItem, DropdownMenuSubMenu,
 *   ContextMenu, and BreadcrumbItem
 *
 * A choice row draws a checkbox or radio indicator before its label on a fine
 * pointer. An icon row draws a 16px icon before its label. When both appear in
 * the same menu level, the menu sets `--_menu-leading-size` from the rendered
 * indicator size (`data-size="sm"` or `data-size="md"`), and icon rows widen
 * and center their start slot to match. Rows without a leading icon keep their
 * label at the row padding. Nested submenus stop the `:has()` search and reset
 * the variable so each menu level aligns independently. Under a coarse pointer,
 * choice indicators move to the row end, so icon rows stay at their own size.
 */

import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';

// Matches CheckboxIndicator and RadioIndicator box sizes.
const INDICATOR_SM = '20px';
const INDICATOR_MD = '24px';

// Steps only through non-menu wrappers (groups, radio groups, drill-in trees).
// Stops at any nested submenu, dialog, or popover so a child submenu never
// widens its parent menu.
const STEP = ':where(:not([role="menu"], [role="dialog"], [popover]))';
const CHOICE = ':is([role="menuitemcheckbox"], [role="menuitemradio"])';

const ownChoice = (marker: string) =>
  `:has(> ${CHOICE}${marker}, > ${STEP} > ${CHOICE}${marker}, > ${STEP} > ${STEP} > ${CHOICE}${marker}, > ${STEP} > ${STEP} > ${STEP} > ${CHOICE}${marker}, > ${STEP} > ${STEP} > ${STEP} > ${STEP} > ${CHOICE}${marker})`;

// Specificity climbs with each arm so `sm` overrides the custom-indicator
// fallback and `md` overrides `sm` regardless of stylesheet order.
const HAS_CHOICE = ownChoice('');
const HAS_SM_CHOICE = ownChoice(' > [data-size="sm"]');
const HAS_MD_CHOICE = ownChoice(' > [data-size="md"][aria-hidden="true"]');

type LeadingSizeByCondition = Readonly<{
  default: string;
  [condition: string]: string;
}>;

type RowLeadingSize = Readonly<{
  default: string;
  '@media (pointer: coarse)': string;
}>;

const menuLeadingSize: Readonly<{
  '--_menu-leading-size': LeadingSizeByCondition;
}> = {
  '--_menu-leading-size': {
    default: 'auto',
    [HAS_CHOICE]: INDICATOR_MD,
    [HAS_SM_CHOICE]: INDICATOR_SM,
    [HAS_MD_CHOICE]: INDICATOR_MD,
  },
};

const rowLeadingColumn: Readonly<{
  '--_item-start-min-inline-size': RowLeadingSize;
  '--_item-start-justify': RowLeadingSize;
}> = {
  '--_item-start-min-inline-size': {
    default: 'var(--_menu-leading-size, auto)',
    '@media (pointer: coarse)': 'auto',
  },
  '--_item-start-justify': {
    default: 'center',
    '@media (pointer: coarse)': 'normal',
  },
};

const styles = stylex.create({
  menu: {...menuLeadingSize},
  row: {...rowLeadingColumn},
});

export const menuLeadingColumnStyles: Readonly<{
  menu: StyleXStyles;
  row: StyleXStyles;
}> = {
  menu: styles.menu as StyleXStyles,
  row: styles.row as StyleXStyles,
};
