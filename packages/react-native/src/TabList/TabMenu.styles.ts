// Copyright (c) Meta Platforms, Inc. and affiliates.

// TabMenu styles (rn-library.md section 4). The trigger is drawn from Tab's tables (Tab.styles.ts) so it lines up
// with its sibling tabs; the menu is DropdownMenu's (DropdownMenu.styles.ts, DropdownMenuItem.styles.ts).
import type {IconName} from '../icons/registry';
import {createStyles} from '../styles/createStyles';

/** The disclosure glyph after the trigger's words (core: a chevron). */
export const TAB_MENU_CHEVRON: IconName = 'chevronDown';

export const useTabMenuStyles = createStyles(a => ({
  wrapper: {flexDirection: 'row', alignItems: 'stretch'},
  fill: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0},
  chevron: {marginStart: -a.tokens.space.s0_5},
}));
