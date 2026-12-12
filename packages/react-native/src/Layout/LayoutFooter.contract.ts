// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Layout/LayoutFooter.doc.mjs) with this library's additions (./LayoutFooter.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   height (CSS length)
//   padding (padding comes from the Layout)
//   role (web accessibility attribute)
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** LayoutFooter core contract: shared by iOS and Android. */
export interface LayoutFooterCoreProps extends AstryxSharedBaseProps {
  /** Footer content. */
  children?: React.ReactNode;
  /** Border at top edge. When unset, the parent Layout's defaultHasDividers decides. */
  hasDivider?: boolean;
  /** Accessible label for the landmark element. */
  label?: string;
}

export const LAYOUT_FOOTER_CONTRACT: ContractData = {
  name: 'LayoutFooter',
  baseTarget: 'container',
  core: {
    children: {kind: 'content', required: false},
    hasDivider: {kind: 'boolean', required: false, default: false},
    label: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['height', 'padding', 'role', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
