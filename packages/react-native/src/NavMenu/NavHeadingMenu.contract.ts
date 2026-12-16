// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/NavMenu/NavMenu.doc.mjs) with this library's additions (./NavHeadingMenu.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides:
//   minWidth (doc type replaced by `number`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** NavHeadingMenu core contract: shared by iOS and Android. */
export interface NavHeadingMenuCoreProps extends AstryxSharedBaseProps {
  /** Menu items. */
  children: React.ReactNode;
  /** Controls min-width and item padding. */
  size?: 'sm' | 'md' | 'lg';
  /** Minimum width override. */
  minWidth?: number;
}

export const NAV_HEADING_MENU_CONTRACT: ContractData = {
  name: 'NavHeadingMenu',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    minWidth: {kind: 'number', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: ['minWidth'],
};
