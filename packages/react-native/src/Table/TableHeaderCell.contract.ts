// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Table/TableHeaderCell.doc.mjs) with this library's additions (./TableHeaderCell.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   width (Children-mode column widths; core's header cells are sized by the page's styles. The same pixel()/proportional() values as a data column's `width`)
//   align (The column’s inline alignment in children mode (data mode: `columns[].align`))
//   sortKey (The column this heading sorts, with the Table’s sort/onSortChange, in children mode)
//   filter (A funnel beside the heading that opens the column’s filter editor)
// library additions (core does not document them; offered on iOS and Android): width, align, sortKey, filter
// type overrides: none
// checkContract warnings: none
// library types, imported:
//   TableColumnWidth (src/Table/internal/types)
//   TableColumnFilter (src/Table/internal/types)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {
  TableColumnFilter,
  TableColumnWidth,
} from '../Table/internal/types';

/** TableHeaderCell core contract: shared by iOS and Android. */
export interface TableHeaderCellCoreProps extends AstryxSharedBaseProps {
  /** Header cell content. */
  children?: React.ReactNode;
  /** Children mode: this column’s width (pixel(n) fixed, pixel(n, {maxTextScale}) growing with the text size, proportional(n, {minWidth}) a share with a floor). Read from the header row’s cells; once any heading has one, every column is sized as in data mode (an omitted width is an equal share with the compact floor) and the body cells follow. */
  width?: TableColumnWidth;
  /** Children mode: the heading’s and its column’s inline alignment. A TableCell’s own align wins for that cell. */
  align?: 'start' | 'center' | 'end';
  /** Children mode: the heading becomes a sort button for this key, cycling the Table’s sort (ascending, descending, off) through onSortChange, with the direction mark beside the words and the direction as its spoken value. */
  sortKey?: string;
  /** A funnel beside the heading: {isActive?, content?, onPress?, accessibilityLabel?}. With content it opens a Popover (a sheet on a compact screen) holding the editor; with onPress alone the caller presents its own. isActive fills the funnel and is spoken. */
  filter?: TableColumnFilter;
}

export const TABLE_HEADER_CELL_CONTRACT: ContractData = {
  name: 'TableHeaderCell',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: false},
    width: {kind: 'named', required: false},
    align: {kind: 'enum', required: false, values: ['start', 'center', 'end']},
    sortKey: {kind: 'string', required: false},
    filter: {kind: 'named', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['width', 'align', 'sortKey', 'filter'],
  typeOverrides: [],
};
