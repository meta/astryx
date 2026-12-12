// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Table/internal/samples.tsx
 * @output Sample records and a children-mode table the Table parts' examples share
 * @position Examples only (not exported). Words are sample data, not interface words.
 */
import React from 'react';
import {
  pixel,
  proportional,
  sortRows,
  Table,
  type TableSortState,
} from '../Table';
import {TableBody} from '../TableBody';
import {TableCell} from '../TableCell';
import {TableFooter} from '../TableFooter';
import {TableHeader} from '../TableHeader';
import {TableHeaderCell} from '../TableHeaderCell';
import {TableRow} from '../TableRow';

export const SAMPLE_PEOPLE = [
  {
    id: 'alice',
    name: 'Alice Chen',
    role: 'Engineer',
    status: 'Active',
    tickets: 12,
  },
  {
    id: 'bob',
    name: 'Bob Smith',
    role: 'Designer',
    status: 'Active',
    tickets: 7,
  },
  {id: 'carol', name: 'Carol Wu', role: 'PM', status: 'Away', tickets: 3},
  {
    id: 'dan',
    name: 'Dan Ortiz',
    role: 'Engineer',
    status: 'Active',
    tickets: 9,
  },
] as const;

/** A small children-mode table: header, body and footer, each part in its place. */
export function ComposedSample({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHeaderCell>Item</TableHeaderCell>
          <TableHeaderCell>Qty</TableHeaderCell>
          <TableHeaderCell>Price</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {children ?? (
          <>
            <TableRow>
              <TableCell>Notebook</TableCell>
              <TableCell>2</TableCell>
              <TableCell>$8.00</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Pens</TableCell>
              <TableCell>10</TableCell>
              <TableCell>$4.50</TableCell>
            </TableRow>
          </>
        )}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          <TableCell>12</TableCell>
          <TableCell>$12.50</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

const COMPOSED_LINES = [
  {item: 'Notebook', qty: 2, price: '$8.00'},
  {item: 'Pens', qty: 10, price: '$4.50'},
  {item: 'Stapler', qty: 1, price: '$12.00'},
];

/** A children-mode table whose header cells carry the column widths, alignments and sort keys. */
export function ComposedWidthsSample({
  sort,
  onSortChange,
}: {
  sort: TableSortState;
  onSortChange: (sort: TableSortState) => void;
}): React.JSX.Element {
  const rows = sortRows(COMPOSED_LINES, sort, [{key: 'item'}, {key: 'qty'}]);
  return (
    <Table sort={sort} onSortChange={onSortChange} isSortedExternally>
      <TableHeader>
        <TableRow>
          <TableHeaderCell
            width={proportional(1, {minWidth: 150})}
            sortKey="item">
            Item
          </TableHeaderCell>
          <TableHeaderCell width={pixel(72)} align="end" sortKey="qty">
            Qty
          </TableHeaderCell>
          <TableHeaderCell width={pixel(104)} align="end">
            Price
          </TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(row => (
          <TableRow key={row.item}>
            <TableCell>{row.item}</TableCell>
            <TableCell>{row.qty}</TableCell>
            <TableCell>{row.price}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
