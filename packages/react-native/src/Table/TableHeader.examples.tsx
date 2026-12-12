// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ComposedSample} from './internal/samples';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableFooter} from './TableFooter';
import {TableHeader, type TableHeaderProps} from './TableHeader';
import {TABLE_HEADER_CONTRACT} from './TableHeader.contract';
import {TableHeaderCell} from './TableHeaderCell';
import {TableRow} from './TableRow';

type Cells = ReadonlyArray<ReadonlyArray<React.ReactNode>>;

/** A children-mode table from rows of cells: an optional header row, body rows and optional footer rows. */
function PartsTable({
  header,
  body,
  footer,
}: {
  header?: ReadonlyArray<React.ReactNode>;
  body: Cells;
  footer?: Cells;
}): React.JSX.Element {
  return (
    <Table>
      {header ? (
        <TableHeader>
          <TableRow>
            {header.map((cell, index) => (
              <TableHeaderCell key={index}>{cell}</TableHeaderCell>
            ))}
          </TableRow>
        </TableHeader>
      ) : null}
      <TableBody>
        {body.map((row, rowIndex) => (
          <TableRow key={rowIndex}>
            {row.map((cell, index) => (
              <TableCell key={index}>{cell}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
      {footer ? (
        <TableFooter>
          {footer.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {row.map((cell, index) => (
                <TableCell key={index}>{cell}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableFooter>
      ) : null}
    </Table>
  );
}

const HEAD = ['Item', 'Qty', 'Price'];
const ROWS: Cells = [
  ['Notebook', '2', '$8.00'],
  ['Pens', '10', '$4.50'],
];
const TOTAL: Cells = [['Total', '12', '$12.50']];

export const examples = defineExamples<TableHeaderProps>({
  name: 'TableHeader',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'TableHeader in a composed table',
      description: 'A children-mode Table with a header, a body and a footer.',
      props: {...seed<TableHeaderProps>('TableHeader', TABLE_HEADER_CONTRACT)},
      source: [
        '<Table>',
        '  <TableHeader>',
        '    <TableRow>',
        '      <TableHeaderCell>Item</TableHeaderCell>',
        '      <TableHeaderCell>Qty</TableHeaderCell>',
        '      <TableHeaderCell>Price</TableHeaderCell>',
        '    </TableRow>',
        '  </TableHeader>',
        '  <TableBody>',
        '    <TableRow>',
        '      <TableCell>Notebook</TableCell>',
        '      <TableCell>2</TableCell>',
        '      <TableCell>$8.00</TableCell>',
        '    </TableRow>',
        '    <TableRow>',
        '      <TableCell>Pens</TableCell>',
        '      <TableCell>10</TableCell>',
        '      <TableCell>$4.50</TableCell>',
        '    </TableRow>',
        '  </TableBody>',
        '  <TableFooter>',
        '    <TableRow>',
        '      <TableCell>Total</TableCell>',
        '      <TableCell>12</TableCell>',
        '      <TableCell>$12.50</TableCell>',
        '    </TableRow>',
        '  </TableFooter>',
        '</Table>',
      ].join('\n'),
      render: () => <ComposedSample />,
    },
  ],
  stories: [
    {
      id: 'long-headers',
      label: 'Long header labels',
      render: () => (
        <PartsTable
          header={[
            'Item name as printed on the invoice',
            'Quantity ordered this month',
            'Unit price before tax',
          ]}
          body={ROWS}
          footer={TOTAL}
        />
      ),
    },
    {
      id: 'header-only',
      label: 'Header over an empty body',
      render: () => <PartsTable header={HEAD} body={[]} />,
    },
    {
      id: 'mixed-scripts',
      label: 'Arabic and Chinese headers',
      render: () => (
        <PartsTable
          header={['البند', '数量', 'Price']}
          body={ROWS}
          footer={TOTAL}
        />
      ),
    },
    {
      id: 'eight-columns',
      label: 'Eight header cells',
      render: () => (
        <PartsTable
          header={[
            'Item',
            'Qty',
            'Price',
            'Tax',
            'Discount',
            'Shipping',
            'Total',
            'Status',
          ]}
          body={[
            [
              'Notebook',
              '2',
              '$8.00',
              '$0.80',
              '$0.00',
              '$1.00',
              '$9.80',
              'Paid',
            ],
          ]}
        />
      ),
    },
  ],
});
