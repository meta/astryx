// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DropdownMenu/DropdownMenuSubMenu.doc.mjs) with this library's additions (./DropdownMenuSubMenu.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   menuWidth (a union of different kinds has no Swift or Kotlin form)
//   delay (hover-open delay for a pointer)
//   hideDelay (hover-close delay for a pointer)
//   menuDataTestId (web test selector for the sub-menu's own menu element; native derives `<id>-menu` from the base id)
//   xstyle (web styling input)
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** DropdownMenuSubMenu core contract: shared by iOS and Android. */
export interface DropdownMenuSubMenuCoreProps extends AstryxSharedBaseProps {
  /** Primary label text for the trigger row. */
  label: string;
  /** Icon to display before the label. See `astryx docs icons` for valid semantic names. */
  icon?: IconName;
  /** Secondary description text displayed below the label. */
  description?: string;
  /** The flyout menu items: the same components used at the top level (DropdownMenuItem, nested DropdownMenuSubMenu, selectable items). */
  children: React.ReactNode;
  /** A disabled submenu renders its trigger row but never opens the flyout. */
  isDisabled?: boolean;
  /** Show a spinner in place of the caret, e.g. while a lazy submenu's children are loading. */
  hasSpinner?: boolean;
  /** Called when the flyout opens or closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** How the sub-menu shows its rows. 'flyout' opens them beside the row; 'drill-in' replaces the menu's rows with them and a Back row, in the same box; 'adaptive' drills in when a finger opened the menu (a coarse pointer, decided when the menu opened) and flies out otherwise. */
  presentation?: 'flyout' | 'drill-in' | 'adaptive';
  /** Content above the sub-menu's rows and outside its menu, a field that filters them, say. It keeps its own keys and presses. With a header or footer the sub-menu's surface (the flyout, or the drilled-in view on a phone) is a modal dialog named by the row, beside the menu rather than inside it: the row says aria-haspopup="dialog", Tab and Shift+Tab move through the header, the rows and the footer and wrap, Escape returns to the row, and a pointer leaving the flyout closes it only once focus leaves too. A ContextMenu does not show it. */
  header?: React.ReactNode;
  /** Content below the sub-menu's rows and outside its menu, a door to where the options are managed, say. Same rules as header. */
  footer?: React.ReactNode;
}

export const DROPDOWN_MENU_SUB_MENU_CONTRACT: ContractData = {
  name: 'DropdownMenuSubMenu',
  baseTarget: 'trigger',
  core: {
    label: {kind: 'string', required: true},
    icon: {kind: 'icon', required: false},
    description: {kind: 'string', required: false},
    children: {kind: 'content', required: true},
    isDisabled: {kind: 'boolean', required: false, default: false},
    hasSpinner: {kind: 'boolean', required: false, default: false},
    onOpenChange: {kind: 'fn', required: false},
    presentation: {
      kind: 'enum',
      required: false,
      values: ['flyout', 'drill-in', 'adaptive'],
      default: 'adaptive',
    },
    header: {kind: 'content', required: false},
    footer: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'menuWidth',
    'delay',
    'hideDelay',
    'menuDataTestId',
    'xstyle',
    'ref',
  ],
  divergesFromUpstream: [],
  typeOverrides: [],
};
