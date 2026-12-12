// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/ContextMenu/ContextMenu.doc.mjs) with this library's additions (./ContextMenu.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   menuWidth (a union of different kinds has no Swift or Kotlin form)
//   triggerXstyle (web styling input)
//   triggerAs (web element choice (a block div or an inline span); a React Native view never flows inside a line of text)
// diverges from upstream:
//   presentation (Core's presentation names drawn surfaces only; 'auto' (the library's default) uses the system menu (UIMenu through the platform package's host) when it can carry every row and draws the popover otherwise, 'native' asks for the system menu and warns in development with the reason when it draws; 'popover', 'bottom-sheet' and 'adaptive' always draw)
// library values added after core’s:
//   presentation (auto, native)
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

export interface ContextMenuOption {
  /** Omitted for an action row; "divider" or "section" for the other two entry kinds. */
  type?: 'divider' | 'section';
  /** Words of an action row (required for one). */
  label?: string;
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  icon?: IconName;
  isDisabled?: boolean;
  variant?: 'default' | 'destructive';
  /** Heading of a section entry. */
  title?: string;
  /** A section entry’s layout: `row` draws its items side by side as icon-only actions (DropdownMenuGroup `layout`). */
  layout?: 'list' | 'row';
  /** An emoji or short text drawn in an action row’s icon place (DropdownMenuItem `glyph`). */
  glyph?: string;
  /** A checked row (true) or an unchecked checkable row (false): drawn with a checkmark column, read as selected or not, and carried to the system menu as an on/off state. Choosing it calls onClick. Leave it undefined for an ordinary action. */
  isChecked?: boolean;
  /** A section entry's selection: 'single' makes its rows a radio group (one checked row; system menus draw it as a single-selection group), 'multiple' a set of independent checkable rows. Rows say which is checked with isChecked; choosing the checked row again closes the menu without calling onClick. Its spoken name is the title, else the menu's name. */
  selection?: 'single' | 'multiple';
  /** Rows of a section, or the nested rows of an action row (a sub-menu). */
  items?: ReadonlyArray<ContextMenuOption>;
}

/** ContextMenu core contract: shared by iOS and Android. */
export interface ContextMenuCoreProps extends AstryxSharedBaseProps {
  /** The trigger area: right-click on this content to open the menu. */
  children: React.ReactNode;
  /** Data-driven menu entries. Pass exactly one of `items` or `menuContent`. Each entry is one of: an action item `{label, onClick?, icon?, isDisabled?, variant?, items?}` (nested `items` open a flyout in popover presentation and drill into a new view in bottom-sheet presentation; variant `"destructive"` renders it in the error color), a divider `{type: "divider"}`, or a section `{type: "section", title?, items: [...action items]}`. */
  items?: ReadonlyArray<ContextMenuOption>;
  /** Custom JSX menu content for compound mode. Pass exactly one of `menuContent` or `items`. */
  menuContent?: React.ReactNode;
  /** Size of menu items: controls padding density. */
  size?: 'sm' | 'md' | 'lg';
  /** Accessible name for the menu surface, announced when it opens. */
  label?: string;
  /** Callback fired when the menu opens or closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Presentation policy. `popover` opens at the pointer position, `bottom-sheet` always uses an action sheet, and `adaptive` uses the BottomSheet on a compact touch screen: a coarse primary pointer, and a viewport narrower than the theme `md` breakpoint (768px by default) or shorter than 500px. */
  presentation?: 'popover' | 'bottom-sheet' | 'adaptive' | 'auto' | 'native';
  /** When true, right-click shows the native browser context menu instead. */
  isDisabled?: boolean;
}

/** ContextMenu ios contract: offered only in the ios view. */
export interface ContextMenuIOSProps {
  /** The card the iOS system context menu lifts above its rows while it is open (UIKit's custom preview; the platform package's system menu, revision 2, `systemMenu.preview`), drawn in the theme's light or dark mode. Shown only when the system menu presents and only in the app's own runtime (a Preview project gets none); the drawn menu (Android, a menu the system cannot carry) has no preview. Width at most the window's less 32 pt, height at most 0.6 of it. Without it the system lifts the touched area itself. */
  preview?: React.ReactNode;
}

export const CONTEXT_MENU_CONTRACT: ContractData = {
  name: 'ContextMenu',
  baseTarget: 'trigger',
  core: {
    children: {kind: 'content', required: true},
    items: {kind: 'array', required: false},
    menuContent: {kind: 'content', required: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    label: {kind: 'string', required: false, default: 'Context menu'},
    onOpenChange: {kind: 'fn', required: false},
    presentation: {
      kind: 'enum',
      required: false,
      values: ['popover', 'bottom-sheet', 'adaptive', 'auto', 'native'],
      default: 'auto',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: ['preview'], android: []},
  projections: {},
  webOnly: ['menuWidth', 'triggerXstyle', 'triggerAs'],
  divergesFromUpstream: ['presentation'],
  typeOverrides: [],
};
