// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DropdownMenu/DropdownMenuCheckboxItem.doc.mjs) with this library's additions (./DropdownMenuCheckboxItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
// diverges from upstream:
//   glyph (An emoji or short text drawn in the icon’s place (a checkable reaction in a row section); core’s icon slot takes a semantic icon name only)
// library additions (core does not document them; offered on iOS and Android): glyph
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** DropdownMenuCheckboxItem core contract: shared by iOS and Android. */
export interface DropdownMenuCheckboxItemCoreProps extends AstryxSharedBaseProps {
  /** Primary label text identifying the item. */
  label?: string;
  /** Secondary description text displayed below the label. */
  description?: string;
  /** Icon to display before the label. See `astryx docs icons` for valid semantic names. */
  icon?: IconName;
  /** Whether the item is checked. Controlled; pair with onChange. */
  value?: boolean;
  /** Callback fired with the next checked state when the item is toggled. */
  onChange?: (checked: boolean) => void;
  /** Whether the item is disabled. A disabled item stays in the accessibility tree as disabled (aria-disabled), and the arrow keys and typeahead reach it so keyboard users find it. The pointer highlight skips it, and activation is blocked. */
  isDisabled?: boolean;
  /** Whether toggling the item closes the menu. Checkbox items default to staying open so several can be toggled in a single session. */
  hasCloseOnSelect?: boolean;
  /** Content to render after the label and description, such as a keyboard shortcut hint or badge. */
  endContent?: React.ReactNode;
  /** An emoji or one or two characters drawn where the icon goes, in its own colours (a reaction such as 👍); in a DropdownMenuGroup `layout="row"` cell it is the cell, shown selected while checked. `icon` wins when both are set. */
  glyph?: string;
}

export const DROPDOWN_MENU_CHECKBOX_ITEM_CONTRACT: ContractData = {
  name: 'DropdownMenuCheckboxItem',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: false},
    description: {kind: 'string', required: false},
    icon: {kind: 'icon', required: false},
    value: {kind: 'boolean', required: false},
    onChange: {kind: 'fn', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    hasCloseOnSelect: {kind: 'boolean', required: false, default: false},
    endContent: {kind: 'content', required: false},
    glyph: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['ref'],
  divergesFromUpstream: ['glyph'],
  typeOverrides: [],
};
