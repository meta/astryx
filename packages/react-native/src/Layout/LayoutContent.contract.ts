// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Layout/LayoutContent.doc.mjs) with this library's additions (./LayoutContent.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   role (web accessibility attribute)
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** LayoutContent core contract: shared by iOS and Android. */
export interface LayoutContentCoreProps extends AstryxSharedBaseProps {
  /** Content. */
  children?: React.ReactNode;
  /** Internal padding using the spacing scale. Overrides the default padding from the layout container. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Enable scrollable overflow. With arithmetic contentWidth values, the scrollport spans through every open side while context-aware insets keep children aligned. */
  isScrollable?: boolean;
  /** Accessible label for the landmark element. While the region scrolls, it also names the scrolling region, which otherwise takes a translated "Content". */
  label?: string;
}

export const LAYOUT_CONTENT_CONTRACT: ContractData = {
  name: 'LayoutContent',
  baseTarget: 'container',
  core: {
    children: {kind: 'content', required: false},
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    isScrollable: {kind: 'boolean', required: false, default: true},
    label: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['role', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
