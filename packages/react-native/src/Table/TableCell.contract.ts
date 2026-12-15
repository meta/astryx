// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Table/TableCell.doc.mjs) with this library's additions (./TableCell.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   align (This cell’s inline alignment in children mode (else the column’s, from its TableHeaderCell or data column))
// library additions (core does not document them; offered on iOS and Android): align
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** TableCell core contract: shared by iOS and Android. */
export interface TableCellCoreProps extends AstryxSharedBaseProps {
  /** Cell content. */
  children?: React.ReactNode;
  /** This cell’s inline alignment; omitted, the column’s (the heading’s `align` in children mode, `columns[].align` in data mode). */
  align?: 'start' | 'center' | 'end';
}

export const TABLE_CELL_CONTRACT: ContractData = {
  name: 'TableCell',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: false},
    align: {kind: 'enum', required: false, values: ['start', 'center', 'end']},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['align'],
  typeOverrides: [],
};
