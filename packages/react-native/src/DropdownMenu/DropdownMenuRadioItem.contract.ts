// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DropdownMenu/DropdownMenuRadioItem.doc.mjs) with this library's additions (./DropdownMenuRadioItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** DropdownMenuRadioItem core contract: shared by iOS and Android. */
export interface DropdownMenuRadioItemCoreProps extends AstryxSharedBaseProps {
  /** The value this item represents within its group. The group's value matches against this to determine the checked state. */
  value: string;
  /** Primary label text identifying the option. */
  label: string;
  /** Secondary description text displayed below the label. */
  description?: string;
  /** Icon to display before the label. See `astryx docs icons` for valid semantic names. */
  icon?: IconName;
  /** Whether this individual radio item is disabled. A disabled item stays in the accessibility tree as disabled (aria-disabled), and the arrow keys and typeahead reach it so keyboard users find it. The pointer highlight skips it, and selection is blocked. */
  isDisabled?: boolean;
  /** Content to render after the label and description, such as a badge or metadata. */
  endContent?: React.ReactNode;
}

export const DROPDOWN_MENU_RADIO_ITEM_CONTRACT: ContractData = {
  name: 'DropdownMenuRadioItem',
  baseTarget: 'root',
  core: {
    value: {kind: 'string', required: true},
    label: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    icon: {kind: 'icon', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    endContent: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
