// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TableCell (rn-library.md section 4; authored by A §1.2: upstream has no components/TableCell.ts).
// Its contract is the `.contract.ts` beside it. `align` is a library addition for children mode (core's <td> is
// aligned by CSS).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TableCell',
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: 'the cell’s content, as on the web'},
  divergesFromUpstream: {
    align:
      'This cell’s inline alignment in children mode (else the column’s, from its TableHeaderCell or data column)',
  },
  libraryProps: {
    align: {
      type: {kind: 'enum', values: ['start', 'center', 'end']},
      optional: true,
      doc: 'This cell’s inline alignment; omitted, the column’s (the heading’s `align` in children mode, `columns[].align` in data mode).',
    },
  },
};
