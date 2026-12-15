// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DropdownMenu/DropdownMenuDivider.doc.mjs) with this library's additions (./DropdownMenuDivider.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** DropdownMenuDivider core contract: shared by iOS and Android. */
export interface DropdownMenuDividerCoreProps extends AstryxSharedBaseProps {}

export const DROPDOWN_MENU_DIVIDER_CONTRACT: ContractData = {
  name: 'DropdownMenuDivider',
  baseTarget: 'root',
  core: {},
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
