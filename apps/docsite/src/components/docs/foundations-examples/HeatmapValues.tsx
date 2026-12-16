// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Collapsible} from '@astryxdesign/core/Collapsible';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';

export function HeatmapValues({
  label,
  tableLabel,
  columns,
  rows,
}: {
  label: string;
  tableLabel: string;
  columns: string[];
  rows: {label: string; values: number[]}[];
}) {
  return (
    <Collapsible
      trigger={
        <Text as="span" type="supporting">
          {label}
        </Text>
      }
      defaultIsOpen={false}>
      <Table aria-label={tableLabel} density="compact">
        <TableHeader>
          <TableRow>
            <TableHeaderCell>Time of day</TableHeaderCell>
            {columns.map(column => (
              <TableHeaderCell key={column}>{column}</TableHeaderCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({label, values}) => (
            <TableRow key={label}>
              <TableHeaderCell scope="row">{label}</TableHeaderCell>
              {values.map((value, index) => (
                <TableCell key={columns[index]}>{value}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Collapsible>
  );
}
