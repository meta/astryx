// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/OverflowList/OverflowList.doc.mjs) with this library's additions (./OverflowList.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream:
//   overflowRenderer (offered here: the function returns React Native content (a "+N" badge, a custom menu) drawn in place of the default MoreMenu indicator and measured the same way (core's returns web UI))
// type overrides:
//   overflowRenderer (doc type replaced by `OverflowRenderer`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   OverflowRenderer (src/OverflowList/overflowRenderer)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {OverflowRenderer} from '../OverflowList/overflowRenderer';

export interface OverflowItem {
  child: React.ReactNode;
  index: number;
}

/** OverflowList core contract: shared by iOS and Android. */
export interface OverflowListCoreProps extends AstryxSharedBaseProps {
  /** Items to render. Each child should be a single element. */
  children: React.ReactNode;
  /** Render function for the overflow indicator. Receives the list of hidden items (each with child and index). Only called when items are overflowing. */
  overflowRenderer?: OverflowRenderer;
  /** Called whenever the collapsed set changes: with the collapsed items once something collapses, and with an empty array once the row widens back out. Membership and order changes report even when the count stays the same; unrelated re-renders and callback identity changes do not. Silent while nothing overflows, including on mount. Use stable React keys for dynamic items. */
  onOverflowChange?: (overflowItems: ReadonlyArray<OverflowItem>) => void;
  /** Gap between items as a spacing token step (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). */
  gap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Minimum number of items to always show, even when overflowing. */
  minVisibleItems?: number;
  /** Maximum number of items to ever show, even when they all fit. The ceiling partner to minVisibleItems; extra items collapse into the overflow indicator. If less than minVisibleItems, the floor wins. */
  maxVisibleItems?: number;
  /** Wrap items across up to this many rows before collapsing the rest into the overflow indicator. A number, not a boolean. Leave undefined (or set 1) for single-line behavior. Assumes uniform row height. */
  maxRows?: number;
  /** Which end to collapse items from when overflow occurs. */
  collapseFrom?: 'start' | 'end';
  /** Controls which element is measured for available width. 'observeSelf' uses the container's own width. 'observeParent' observes the parent element, useful when the list should stay content-sized while still detecting available space. */
  behavior?: 'observeSelf' | 'observeParent';
}

export const OVERFLOW_LIST_CONTRACT: ContractData = {
  name: 'OverflowList',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    overflowRenderer: {kind: 'named', required: false},
    onOverflowChange: {kind: 'fn', required: false},
    gap: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
      default: 2,
    },
    minVisibleItems: {kind: 'number', required: false, default: 0},
    maxVisibleItems: {kind: 'number', required: false},
    maxRows: {kind: 'number', required: false},
    collapseFrom: {
      kind: 'enum',
      required: false,
      values: ['start', 'end'],
      default: 'end',
    },
    behavior: {
      kind: 'enum',
      required: false,
      values: ['observeSelf', 'observeParent'],
      default: 'observeSelf',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: ['overflowRenderer'],
  typeOverrides: ['overflowRenderer'],
};
