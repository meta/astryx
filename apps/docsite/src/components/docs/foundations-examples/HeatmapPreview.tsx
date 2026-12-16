// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input The heatmap's shared colors, domain, and sample data.
 * @output The live heatmap with a matching scale and exact values.
 * @position Styling guide preview, outside the copyable chart example.
 */

import {Collapsible} from '@astryxdesign/core/Collapsible';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import OrdersHeatmap, {days, domain, rows, useOrderColorRamp} from './Heatmap';

export default function HeatmapPreview() {
  const colorRange = useOrderColorRamp();
  const [min, max] = domain;

  return (
    <VStack gap={3}>
      <OrdersHeatmap />
      <VStack gap={1}>
        <div
          aria-hidden="true"
          style={{
            height: 12,
            background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`,
          }}
        />
        <HStack justify="between">
          {[min, (min + max) / 2, max].map(count => (
            <Text key={count} type="supporting">
              {count} orders
            </Text>
          ))}
        </HStack>
      </VStack>
      <Collapsible trigger="View exact order counts" defaultIsOpen={false}>
        <Table
          aria-label="Sample online orders by day and time of day"
          density="compact">
          <TableHeader>
            <TableRow>
              <TableHeaderCell>Time of day</TableHeaderCell>
              {days.map(day => (
                <TableHeaderCell key={day}>{day}</TableHeaderCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({window, orders}) => (
              <TableRow key={window}>
                <TableHeaderCell scope="row">{window}</TableHeaderCell>
                {orders.map((count, index) => (
                  <TableCell key={days[index]}>{count}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Collapsible>
    </VStack>
  );
}
