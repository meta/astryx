// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DropdownMenu/DropdownMenu.doc.mjs) with this library's additions (./DropdownMenu.additions.ts).
// Written against core 0.7.17.
// web-only, not offered here:
//   menuWidth (a union of different kinds has no Swift or Kotlin form)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   isDisabled (A renderTrigger menu needs a way to be disabled without a `button`; it also disables the built-in Button)
//   renderTrigger (offered here (for a menu on an avatar, a chip or a row): the function returns React Native content and receives {onClick, aria-haspopup, aria-expanded, isDisabled}, the web's names, so the web's spread works. The control names the menu's trigger (its own label) and stays inside the system menu host when the menu goes native)
//   presentation (Core's presentation names drawn surfaces only; 'auto' (the library's default) uses the system menu (UIMenu through the platform package's host) when it can carry every row and draws the popover otherwise, 'native' asks for the system menu and warns in development with the reason when it draws; 'popover', 'bottom-sheet' and 'adaptive' always draw)
//   triggerLook (The trigger drawn as a screen title that opens the menu (UIKit’s navigation-bar title menu, SwiftUI’s toolbarTitleMenu) instead of a button)
//   title (A visible title above the menu’s rows, as UIMenu’s `title` and SwiftUI Menu’s section header give)
// library values added after core’s:
//   presentation (auto, native)
// library additions (core does not document them; offered on iOS and Android): onPress, title, isDisabled, triggerLook
// type overrides:
//   renderTrigger (doc type replaced by `DropdownMenuTriggerRenderer`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   DropdownMenuTriggerRenderer (src/DropdownMenu/triggerRenderer)
// forwarded handle: none
// Base props attach to the trigger.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';
import type {DropdownMenuTriggerRenderer} from '../DropdownMenu/triggerRenderer';

export interface DropdownMenuButtonProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  isDisabled?: boolean;
  isLoading?: boolean;
  tooltip?: string;
  /** Core Button `isIconOnly`, which core’s `button` takes (Button props except onClick): the trigger draws as an icon-only square (needs `icon`) and `label` stays its accessibility name. A header action spelled out at large text sizes can collapse to its icon this way (QA-A-6). Divergence: with no `tooltip` the label becomes the long-press tooltip (core leaves the tooltip to the caller). */
  isIconOnly?: boolean;
  /** The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: "Approve Ana's request"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out. */
  accessibilityLabel?: string;
  /** What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control. */
  accessibilityHint?: string;
  /** With `isIconOnly`: what the icon-only trigger sits on, as IconButton `surface` — 'glass' draws it as a 44 pt circle on the platform's glass material (a menu button floating over content or media, a camera's flash). */
  surface?: 'default' | 'glass';
}

export interface DropdownMenuOption {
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
  href?: string;
  description?: string;
  endContent?: React.ReactNode;
  hasCloseOnSelect?: boolean;
  id?: string;
  /** A checked row (true) or an unchecked checkable row (false): drawn with a checkmark column, read as selected or not, and carried to the system menu as an on/off state. Choosing it calls onClick. Leave it undefined for an ordinary action. */
  isChecked?: boolean;
  /** A section entry's selection: 'single' makes its rows a radio group (one checked row; system menus draw it as a single-selection group), 'multiple' a set of independent checkable rows. Rows say which is checked with isChecked; choosing the checked row again closes the menu without calling onClick. Its spoken name is the title, else the menu's name. */
  selection?: 'single' | 'multiple';
  /** Rows of a section, or the nested rows of an action row (a sub-menu). */
  items?: ReadonlyArray<DropdownMenuOption>;
}

/** DropdownMenu core contract: shared by iOS and Android. */
export interface DropdownMenuCoreProps extends AstryxSharedBaseProps {
  /** Props for the trigger button (Button props except onClick). Mutually exclusive with `renderTrigger`. */
  button?: DropdownMenuButtonProps;
  /** Draws the control the menu hangs off (an IconButton, a chip, an avatar, a list row) instead of the built-in Button. It receives the web's {onClick, aria-haspopup, aria-expanded} plus isDisabled, so the web's spread works unchanged: `renderTrigger={props => <IconButton icon="moreHorizontal" label="More" {...props} />}`. IconButton and Button say the menu's state (expanded or collapsed) and, for aria-haspopup 'menu', the hint "Menu"; aria-haspopup is 'dialog', with no hint, for a menu that opens as a dialog: a bottom sheet, or a drawn menu whose header or footer renders something. isDisabled is DropdownMenu's own (a library prop): through the spread the control draws disabled, and onClick does nothing meanwhile. A React Native Pressable takes aria-expanded itself but says nothing while closed on iOS, and has no popup attribute. Avatar, Token and list rows take no expanded state, so as a trigger they do not say whether the menu is open. Inside an AppHeader, a menu whose trigger is an IconButton, a Button or a `button` with an icon becomes the header's bar menu: renderTrigger is called only to read that control, its output is not drawn, and the bar menu sets the expanded state but gives no "Menu" hint and no iOS "collapsed" value. aria-controls is web-only. The control's own label names the trigger. Mutually exclusive with `button`. */
  renderTrigger?: DropdownMenuTriggerRenderer;
  /** Array of menu entries. Each entry is one of: an action item `{label, onClick?, href?, target?, rel?, icon?, description?, endContent?, isDisabled?, variant?, hasCloseOnSelect?, id?}` (`href` makes the row a real link, so a modified click keeps the browser's meaning; variant `"destructive"` renders it in the error color; `endContent` holds trailing content such as a keyboard-shortcut hint; `id` is the row's stable React key, needed only when the array reorders or filters), a divider `{type: "divider"}`, or a section `{type: "section", title?, id?, items: [...action items]}`. */
  items: ReadonlyArray<DropdownMenuOption>;
  /** Presentation surface for data-driven items. 'popover' stays anchored, 'bottom-sheet' always renders the actions in a modal BottomSheet, and 'adaptive' uses a BottomSheet on compact coarse-pointer layouts while remaining anchored elsewhere. Compound children currently support popover only. Omitted, the menu is anchored, and under a finger or a pen, on every device, its trigger opens as it is pressed (inside a scroll view, after the 150 ms content-touch delay), and the opening finger picks after moving 10 px. Pass 'popover' to keep the pointer behavior on every device, a 500 ms hold included. */
  presentation?: 'popover' | 'bottom-sheet' | 'adaptive' | 'auto' | 'native';
  /** Controlled open state for the menu. Mounting with true renders the menu open without moving focus into it; focus moves to the first item only when the menu opens after mount. */
  isMenuOpen?: boolean;
  /** Callback fired when the open state changes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Maximum height in pixels for the popover presentation, for a menu that must fit its rows. Lifts the default 300px cap; the viewport still bounds it. */
  menuMaxHeight?: number;
  /** Content above the rows and outside the menu itself — a filter field, a toggle. A menu holds only its rows, so a control that is not a row goes here or in `footer`, never among the rows. It keeps its own keys and presses. With a header or footer the popover is a modal dialog around the menu: Tab and Shift+Tab move through the header, the menu and the footer and wrap at either end, and Escape closes. The bottom sheet shows it above the actions. */
  header?: React.ReactNode;
  /** Content below the rows and outside the menu itself — a "Create" button. Tab from the menu moves into it, and Tab past its last control wraps to the start of the dialog (see `header`). The bottom sheet shows it below the actions. */
  footer?: React.ReactNode;
  /** Popover placement relative to the trigger. Ignored by the bottom-sheet presentation. Logical: start/end resolve against the menu's own inherited direction (RTL mirrors). */
  placement?: 'above' | 'below' | 'start' | 'end';
  /** Popover alignment along the placement axis. Ignored by the bottom-sheet presentation. Logical: start/end follow the menu's own inherited direction (RTL mirrors). */
  alignment?: 'start' | 'center' | 'end';
  /** Callback fired for accepted trigger activation. The trailing click from the same press that light-dismissed the menu is ignored. */
  onClick?: () => void;
  /** Whether to show a chevron icon on the trigger button. Set to false for icon-only triggers. */
  hasChevron?: boolean;
  /** Compound-mode menu content: DropdownMenuItem, DropdownMenuDivider, DropdownMenuSubMenu (a flyout on a laptop, a drilled-in view with a Back row on a phone), and the selectable items. Mutually exclusive with `items`. */
  children?: React.ReactNode;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** The menu's title: a short line above its rows saying what the menu is about (who made the item and when, a byline). On iOS it is the system menu's title (UIMenu `title`: small secondary words above the rows); on Android and in the drawn menu, a header line in the supporting type above the rows. Read as a heading. With a plain-text `header` too, the title is the menu's title and the header a line under it (the menu then draws, since the system menu has one title); a `header` alone that is plain text is the system menu's title. */
  title?: string;
  /** Disables the trigger: the built-in Button (as `button.isDisabled`) or a renderTrigger control (its onClick does nothing and it receives isDisabled). */
  isDisabled?: boolean;
  /** How the trigger is drawn: `button` (core’s Button look), `title` (the navigation bar’s title type with a small chevron, no fill: a title that opens a menu of places or modes) or `large-title` (a large title at the top of a page). `button.label` is the title’s words. A title look is the screen’s heading for screen readers (the header role, so the headings rotor finds it) and keeps the expanded state and the activate action; React Native gives an element one role, so it is not also announced as a button. */
  triggerLook?: 'button' | 'title' | 'large-title';
}

export const DROPDOWN_MENU_CONTRACT: ContractData = {
  name: 'DropdownMenu',
  baseTarget: 'trigger',
  core: {
    button: {kind: 'named', required: false},
    renderTrigger: {kind: 'named', required: false},
    items: {kind: 'array', required: true},
    presentation: {
      kind: 'enum',
      required: false,
      values: ['popover', 'bottom-sheet', 'adaptive', 'auto', 'native'],
      default: 'auto',
    },
    isMenuOpen: {kind: 'boolean', required: false},
    onOpenChange: {kind: 'fn', required: false},
    menuMaxHeight: {kind: 'number', required: false},
    header: {kind: 'content', required: false},
    footer: {kind: 'content', required: false},
    placement: {
      kind: 'enum',
      required: false,
      values: ['above', 'below', 'start', 'end'],
      default: 'below',
    },
    alignment: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'start',
    },
    onClick: {kind: 'fn', required: false},
    hasChevron: {kind: 'boolean', required: false, default: true},
    children: {kind: 'content', required: false},
    onPress: {kind: 'fn', required: false},
    title: {kind: 'string', required: false},
    isDisabled: {kind: 'boolean', required: false},
    triggerLook: {
      kind: 'enum',
      required: false,
      values: ['button', 'title', 'large-title'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['menuWidth'],
  divergesFromUpstream: [
    'onPress',
    'isDisabled',
    'renderTrigger',
    'presentation',
    'triggerLook',
    'title',
  ],
  typeOverrides: ['renderTrigger'],
};
