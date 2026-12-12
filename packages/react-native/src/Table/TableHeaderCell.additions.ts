// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TableHeaderCell (rn-library.md section 4; authored by A §1.2: upstream has no components/TableHeaderCell.ts).
// Its contract is the `.contract.ts` beside it. `width`, `align`, `sortKey` and `filter` are library additions for
// children mode: core's <th> takes its width from CSS and sorts through a plugin; here the header row's cells declare
// the columns, as data mode's `columns` do.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TableHeaderCell',
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: 'the column heading’s content, as on the web'},
  typeImports: {
    TableColumnWidth: 'Table/internal/types',
    TableColumnFilter: 'Table/internal/types',
  },
  divergesFromUpstream: {
    width:
      "Children-mode column widths; core's header cells are sized by the page's styles. The same pixel()/proportional() values as a data column's `width`",
    align:
      'The column’s inline alignment in children mode (data mode: `columns[].align`)',
    sortKey:
      'The column this heading sorts, with the Table’s sort/onSortChange, in children mode',
    filter: 'A funnel beside the heading that opens the column’s filter editor',
  },
  libraryProps: {
    width: {
      type: {kind: 'named', name: 'TableColumnWidth'},
      optional: true,
      doc: 'Children mode: this column’s width (pixel(n) fixed, pixel(n, {maxTextScale}) growing with the text size, proportional(n, {minWidth}) a share with a floor). Read from the header row’s cells; once any heading has one, every column is sized as in data mode (an omitted width is an equal share with the compact floor) and the body cells follow.',
    },
    align: {
      type: {kind: 'enum', values: ['start', 'center', 'end']},
      optional: true,
      doc: 'Children mode: the heading’s and its column’s inline alignment. A TableCell’s own align wins for that cell.',
    },
    sortKey: {
      type: {kind: 'string'},
      optional: true,
      doc: 'Children mode: the heading becomes a sort button for this key, cycling the Table’s sort (ascending, descending, off) through onSortChange, with the direction mark beside the words and the direction as its spoken value.',
    },
    filter: {
      type: {kind: 'named', name: 'TableColumnFilter'},
      optional: true,
      doc: 'A funnel beside the heading: {isActive?, content?, onPress?, accessibilityLabel?}. With content it opens a Popover (a sheet on a compact screen) holding the editor; with onPress alone the caller presents its own. isActive fills the funnel and is spoken.',
    },
  },
};
