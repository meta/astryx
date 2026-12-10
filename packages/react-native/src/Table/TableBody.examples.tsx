// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ComposedSample} from './internal/samples';
import {Table} from './Table';
import {TableBody, type TableBodyProps} from './TableBody';
import {TABLE_BODY_CONTRACT} from './TableBody.contract';
import {TableCell} from './TableCell';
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
const ROWS: Cells = [
  ['Notebook', '2', '$8.00'],
  ['Pens', '10', '$4.50'],
];
const TOTAL: Cells = [['Total', '12', '$12.50']];

export const examples = defineExamples<TableBodyProps>({
  name: 'TableBody',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'TableBody in a composed table',
      description: 'A children-mode Table with a header, a body and a footer.',
      props: {...seed<TableBodyProps>('TableBody', TABLE_BODY_CONTRACT)},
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
      id: 'empty-body',
      label: 'Empty body',
      render: () => <PartsTable header={HEAD} body={[]} footer={TOTAL} />,
    },
    {
      id: 'one-row',
      label: 'One row',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[['Notebook', '2', '$8.00']]}
          footer={[['Total', '2', '$8.00']]}
        />
      ),
    },
    {
      id: 'thirty-rows',
      label: 'Thirty rows',
      render: () => (
        <PartsTable
          header={HEAD}
          body={Array.from({length: 30}, (_, index) => [
            `Item ${index + 1}`,
            String(index + 1),
            `$${(index + 1) * 2}.00`,
          ])}
          footer={[['Total', '465', '$930.00']]}
        />
      ),
    },
    {
      id: 'long-rows',
      label: 'Rows with long text',
      render: () => (
        <PartsTable
          header={HEAD}
          body={[
            [
              'Recycled paper notebook with a dotted grid and a lay-flat binding',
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
      id: 'body-only',
      label: 'Body without a header or footer',
      render: () => <PartsTable body={ROWS} />,
    },
  ],
});
