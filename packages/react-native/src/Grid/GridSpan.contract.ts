// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Grid/GridSpan.doc.mjs) with this library's additions (./GridSpan.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (unsupported type "React.CSSProperties")
//   ref (web element reference)
// diverges from upstream: none
// type overrides:
//   columns (doc type replaced by `number`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** GridSpan core contract: shared by iOS and Android. */
export interface GridSpanCoreProps extends AstryxSharedBaseProps {
  /** Columns to span; use `'full'` to span all explicit columns. */
  columns?: number;
  /** Rows to span. */
  rows?: number;
  /** Content. */
  children?: React.ReactNode;
}

export const GRID_SPAN_CONTRACT: ContractData = {
  name: 'GridSpan',
  baseTarget: 'container',
  core: {
    columns: {kind: 'number', required: false},
    rows: {kind: 'number', required: false},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: ['columns'],
};
