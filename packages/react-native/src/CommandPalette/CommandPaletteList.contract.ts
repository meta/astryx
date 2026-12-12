// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CommandPalette/CommandPaletteList.doc.mjs) with this library's additions (./CommandPaletteList.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** CommandPaletteList core contract: shared by iOS and Android. */
export interface CommandPaletteListCoreProps extends AstryxSharedBaseProps {
  /** Items, groups, and empty states. */
  children: React.ReactNode;
  /** Accessible label for the listbox. */
  label?: string;
}

export const COMMAND_PALETTE_LIST_CONTRACT: ContractData = {
  name: 'CommandPaletteList',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    label: {kind: 'string', required: false, default: 'Commands'},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
