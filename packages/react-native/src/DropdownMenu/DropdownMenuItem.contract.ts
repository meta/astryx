// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DropdownMenu/DropdownMenuItem.doc.mjs) with this library's additions (./DropdownMenuItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   target (HTML link target)
//   rel (HTML link relationship)
//   xstyle (web styling input)
//   ref (web element reference)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   glyph (An emoji or short text drawn in the icon’s place (a reaction); core’s icon slot takes a semantic icon name only, which a system menu maps to a platform symbol)
// library additions (core does not document them; offered on iOS and Android): onPress, glyph
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** DropdownMenuItem core contract: shared by iOS and Android. */
export interface DropdownMenuItemCoreProps extends AstryxSharedBaseProps {
  /** Icon to display before the label. See `astryx docs icons` for valid semantic names. */
  icon?: IconName;
  /** Primary label text. */
  label: string;
  /** Secondary description text displayed below the label. */
  description?: string;
  /** Callback when the item is selected. A keyboard activation arrives as a synthesized click carrying the key's modifiers. On a row with `href` it runs before the browser navigates and is skipped for a modified click (⌘, Ctrl, Shift, Alt, middle button), which is left to the browser. */
  onClick?: () => void;
  /** Address the row navigates to. The row then renders as a real anchor with role="menuitem" (through LinkProvider), so a modified click or a middle click keeps the browser's meaning — a new tab — instead of running onClick. */
  href?: string;
  /** Whether the row is unavailable. Disabled rows expose aria-disabled, remove link destinations, and suppress activation. */
  isDisabled?: boolean;
  /** Non-interactive content rendered after the label and description. */
  endContent?: React.ReactNode;
  /** Whether activating the item closes the menu. Set false for an action that reports its result on the item itself. */
  hasCloseOnSelect?: boolean;
  /** Visual variant. 'destructive' renders the label, description, and icon in the error color for dangerous actions (e.g. Delete). */
  variant?: 'default' | 'destructive';
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** An emoji or one or two characters drawn where the icon goes, in its own colours (a reaction such as 👍). A system menu renders it as the row’s image; `icon` wins when both are set. */
  glyph?: string;
}

export const DROPDOWN_MENU_ITEM_CONTRACT: ContractData = {
  name: 'DropdownMenuItem',
  baseTarget: 'root',
  core: {
    icon: {kind: 'icon', required: false},
    label: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    href: {kind: 'string', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    endContent: {kind: 'content', required: false},
    hasCloseOnSelect: {kind: 'boolean', required: false, default: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['default', 'destructive'],
      default: 'default',
    },
    onPress: {kind: 'fn', required: false},
    glyph: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['target', 'rel', 'xstyle', 'ref'],
  divergesFromUpstream: ['onPress', 'glyph'],
  typeOverrides: [],
};
