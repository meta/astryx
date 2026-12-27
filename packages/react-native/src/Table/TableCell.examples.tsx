// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ComposedSample} from './internal/samples';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell, type TableCellProps} from './TableCell';
import {TABLE_CELL_CONTRACT} from './TableCell.contract';
import {TableFooter} from './TableFooter';
import {TableHeader} from './TableHeader';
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
const TOTAL: Cells = [['Total', '12', '$12.50']];

export const examples = defineExamples<TableCellProps>({
  name: 'TableCell',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'TableCell in a composed table',
      description: 'A children-mode Table with a header, a body and a footer.',
      props: {...seed<TableCellProps>('TableCell', TABLE_CELL_CONTRACT)},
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
      id: 'empty-cell',
      label: 'Empty cells',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[
            ['Notebook', '', '$8.00'],
            ['', '10', ''],
          ]}
          footer={TOTAL}
        />
      ),
    },
    {
      id: 'long-text',
      label: 'Long cell text',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[
            [
              'Recycled paper notebook with a dotted grid, a lay-flat binding and a ribbon marker',
              '2',
              '$8.00',
            ],
            ['Pens', '10', '$4.50'],
          ]}
          footer={TOTAL}
        />
      ),
    },
    {
      id: 'unbroken',
      label: 'One long unbroken value',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[
            [
              'https://example.com/store/products/recycled-paper-notebook-dotted-grid',
              '2',
              '$8.00',
            ],
            ['Pens', '10', '$4.50'],
          ]}
          footer={TOTAL}
        />
      ),
    },
    {
      id: 'mixed-scripts',
      label: 'Arabic and Chinese values',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[
            ['笔记本 · 李小龍', '2', '¥56.00'],
            ['أقلام حبر', '10', '٤٫٥٠ $'],
          ]}
          footer={TOTAL}
        />
      ),
    },
    {
      id: 'number-extremes',
      label: 'Zero and very large numbers',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[
            ['Notebook', '0', '$0.00'],
            ['Office chairs', '1,250,000', '$1,234,567,890.99'],
          ]}
          footer={[['Total', '1,250,000', '$1,234,567,890.99']]}
        />
      ),
    },
    {
      id: 'badge-cell',
      label: 'A badge in a cell',
      render: () => (
        <PartsTable
          header={['Item', 'Stock', 'Price']}
          body={[
            [
              'Notebook',
              <Badge key="stock" label="In stock" variant="success" />,
              '$8.00',
            ],
            [
              'Pens',
              <Badge key="stock" label="Low" variant="warning" />,
              '$4.50',
            ],
          ]}
        />
      ),
    },
    {
      id: 'control-cell',
      label: 'A button in a cell',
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
            [
              'Pens',
              '10',
              <Button
                key="remove"
                label="Remove"
                variant="ghost"
                size="sm"
                onClick={() => undefined}
              />,
            ],
          ]}
        />
      ),
    },
  ],
});
