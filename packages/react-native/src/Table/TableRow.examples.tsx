// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ComposedSample} from './internal/samples';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableFooter} from './TableFooter';
import {TableHeader} from './TableHeader';
import {TableHeaderCell} from './TableHeaderCell';
import {TableRow, type TableRowProps} from './TableRow';
import {TABLE_ROW_CONTRACT} from './TableRow.contract';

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
const TOTAL: Cells = [['Total', '12', '$12.50']];

export const examples = defineExamples<TableRowProps>({
  name: 'TableRow',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'TableRow in a composed table',
      description: 'A children-mode Table with a header, a body and a footer.',
      props: {...seed<TableRowProps>('TableRow', TABLE_ROW_CONTRACT)},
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
      id: 'one-cell',
      label: 'Rows with one cell',
      render: () => (
        <PartsTable header={['Item']} body={[['Notebook'], ['Pens']]} />
      ),
    },
    {
      id: 'eight-cells',
      label: 'Rows with eight cells',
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
            ['Pens', '10', '$4.50', '$0.45', '$0.50', '$0.00', '$4.45', 'Due'],
          ]}
        />
      ),
    },
    {
      id: 'fewer-cells',
      label: 'A row with fewer cells than the header',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[['Notebook', '2', '$8.00'], ['Gift wrap']]}
          footer={TOTAL}
        />
      ),
    },
    {
      id: 'with-control',
      label: 'A row with a button',
      render: () => (
        <PartsTable
          header={['Item', 'Qty', '']}
          body={[
            [
              'Notebook',
              '2',
              <Button
                key="remove"
                label="Remove"
                variant="ghost"
                size="sm"
                onClick={() => undefined}
              />,
            ],
            ['Pens', '10', ''],
          ]}
        />
      ),
    },
    {
      id: 'with-badge',
      label: 'A row with a badge',
      render: () => (
        <PartsTable
          header={['Item', 'Stock']}
          body={[
            [
              'Notebook',
              <Badge key="stock" label="In stock" variant="success" />,
            ],
            ['Pens', <Badge key="stock" label="Sold out" variant="error" />],
          ]}
        />
      ),
    },
    {
      id: 'long-row',
      label: 'A row with long text in every cell',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[
            [
              'Recycled paper notebook with a dotted grid',
              'Two boxes of twelve',
              'Eight dollars per box before tax',
            ],
          ]}
        />
      ),
    },
  ],
});
