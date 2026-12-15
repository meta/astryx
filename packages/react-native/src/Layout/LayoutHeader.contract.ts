// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Layout/LayoutHeader.doc.mjs) with this library's additions (./LayoutHeader.additions.ts).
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

/** LayoutHeader core contract: shared by iOS and Android. */
export interface LayoutHeaderCoreProps extends AstryxSharedBaseProps {
  /** Header content. */
  children?: React.ReactNode;
  /** Border at bottom edge. When unset, the parent Layout's defaultHasDividers decides. */
  hasDivider?: boolean;
  /** Accessible label for the landmark element. */
  label?: string;
  /** Block-end (bottom) padding, using the spacing scale. Overrides padding on that edge only; paddingBlockEnd={0} docks the last child on the header bottom edge. */
  paddingBlockEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
}

export const LAYOUT_HEADER_CONTRACT: ContractData = {
  name: 'LayoutHeader',
  baseTarget: 'container',
  core: {
    children: {kind: 'content', required: false},
    hasDivider: {kind: 'boolean', required: false, default: false},
    label: {kind: 'string', required: false},
    paddingBlockEnd: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['height', 'padding', 'role', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
