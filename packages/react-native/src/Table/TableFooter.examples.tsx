// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ComposedSample} from './internal/samples';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableFooter, type TableFooterProps} from './TableFooter';
import {TABLE_FOOTER_CONTRACT} from './TableFooter.contract';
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
const ROWS: Cells = [
  ['Notebook', '2', '$8.00'],
  ['Pens', '10', '$4.50'],
];

export const examples = defineExamples<TableFooterProps>({
  name: 'TableFooter',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'TableFooter in a composed table',
      description: 'A children-mode Table with a header, a body and a footer.',
      props: {...seed<TableFooterProps>('TableFooter', TABLE_FOOTER_CONTRACT)},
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
      id: 'long-footer',
      label: 'Long footer text',
      render: () => (
        <PartsTable
          header={HEAD}
          body={ROWS}
          footer={[
            [
              'Total including tax and shipping to the delivery address',
              '12',
              '$12.50',
            ],
          ]}
        />
      ),
    },
    {
      id: 'empty-footer-cells',
      label: 'Empty footer cells',
      render: () => (
        <PartsTable
          header={HEAD}
          body={ROWS}
          footer={[['Total', '', '$12.50']]}
        />
      ),
    },
    {
      id: 'two-footer-rows',
      label: 'Two footer rows',
      render: () => (
        <PartsTable
          header={HEAD}
          body={ROWS}
          footer={[
            ['Subtotal', '12', '$12.50'],
            ['Tax', '', '$1.25'],
          ]}
        />
      ),
    },
    {
      id: 'footer-without-body-rows',
      label: 'Footer under an empty body',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[]}
          footer={[['Total', '0', '$0.00']]}
        />
      ),
    },
    {
      id: 'mixed-scripts',
      label: 'Arabic and Chinese footer',
      render: () => (
        <PartsTable
          header={HEAD}
          body={ROWS}
          footer={[['المجموع · 合计', '12', '$12.50']]}
        />
      ),
    },
  ],
});
