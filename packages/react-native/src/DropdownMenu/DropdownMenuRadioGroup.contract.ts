// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DropdownMenu/DropdownMenuRadioGroup.doc.mjs) with this library's additions (./DropdownMenuRadioGroup.additions.ts).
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

/** DropdownMenuRadioGroup core contract: shared by iOS and Android. */
export interface DropdownMenuRadioGroupCoreProps extends AstryxSharedBaseProps {
  /** The currently selected value in the group. Pass undefined when nothing is selected yet. */
  value: string;
  /** Callback fired when the selected value changes. */
  onChange: (value: string) => void;
  /** Accessible name for the group, applied as aria-label so screen readers announce the radios as a named set, e.g. "Sort by". Required even when aria-labelledby (via base props) points to visible text; that visible reference becomes the computed name while label remains the fallback. */
  label: string;
  /** Whether selecting a value closes the menu. Radio items default to closing on selection (a single-choice commit). */
  hasCloseOnSelect?: boolean;
  /** The DropdownMenuRadioItems that make up the group. */
  children: React.ReactNode;
}

export const DROPDOWN_MENU_RADIO_GROUP_CONTRACT: ContractData = {
  name: 'DropdownMenuRadioGroup',
  baseTarget: 'root',
  core: {
    value: {kind: 'string', required: true},
    onChange: {kind: 'fn', required: true},
    label: {kind: 'string', required: true},
    hasCloseOnSelect: {kind: 'boolean', required: false, default: true},
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
