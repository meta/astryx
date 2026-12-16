// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input The heatmap's shared colors, domain, and sample data.
 * @output The live heatmap with a matching scale and exact values.
 * @position Styling guide preview, outside the copyable chart example.
 */

import {Collapsible} from '@astryxdesign/core/Collapsible';
import {VStack} from '@astryxdesign/core/Layout';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {HeatmapScale} from './HeatmapScale';
import OrdersHeatmap, {days, domain, rows, useOrderColorRamp} from './Heatmap';

export default function HeatmapPreview() {
  const colorRange = useOrderColorRamp();

  return (
    <VStack gap={3}>
      <OrdersHeatmap />
      <HeatmapScale colors={colorRange} domain={domain} unit="orders" />
      <Collapsible
        trigger={
          <Text as="span" type="supporting">
            View exact order counts
          </Text>
        }
        defaultIsOpen={false}>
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
