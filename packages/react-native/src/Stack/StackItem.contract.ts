// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Stack/Stack.doc.mjs) with this library's additions (./StackItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   as (web element choice)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** StackItem core contract: shared by iOS and Android. */
export interface StackItemCoreProps extends AstryxSharedBaseProps {
  /** Flex grow behavior: static keeps natural size, fill expands to consume remaining space. */
  size?: 'static' | 'fill';
  /** Enables scrollable overflow (overflow: auto). StackItem already applies the flex min-height/min-width reset, so <StackItem size="fill" isScrollable> is a complete scroll region. Matches isScrollable on LayoutContent and LayoutPanel. While its content overflows, a div or span item is a group named by aria-label, or by a translated "Content"; another element keeps its own role. */
  isScrollable?: boolean;
  /** Override the cross-axis alignment for this individual item, ignoring the parent stack alignment. */
  crossAlignSelf?: 'start' | 'center' | 'end' | 'stretch';
  /** Item content. */
  children?: React.ReactNode;
}

export const STACK_ITEM_CONTRACT: ContractData = {
  name: 'StackItem',
  baseTarget: 'container',
  core: {
    size: {
      kind: 'enum',
      required: false,
      values: ['static', 'fill'],
      default: 'static',
    },
    isScrollable: {kind: 'boolean', required: false, default: false},
    crossAlignSelf: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end', 'stretch'],
    },
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['as', 'xstyle', 'className', 'style', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
