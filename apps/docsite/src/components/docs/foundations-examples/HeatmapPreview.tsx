// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input The heatmap's shared colors, domain, and sample data.
 * @output The live heatmap with a matching scale and exact values.
 * @position Styling guide preview, outside the copyable chart example.
 */

import {VStack} from '@astryxdesign/core/Layout';
import {HeatmapScale} from './HeatmapScale';
import {HeatmapValues} from './HeatmapValues';
import OrdersHeatmap, {days, domain, rows, useOrderColorRamp} from './Heatmap';

export default function HeatmapPreview() {
  const colorRange = useOrderColorRamp();

  return (
    <VStack gap={3}>
      <OrdersHeatmap />
      <HeatmapScale colors={colorRange} domain={domain} unit="orders" />
      <HeatmapValues
        label="View exact order counts"
        tableLabel="Sample online orders by day and time of day"
        columns={days}
        rows={rows.map(({window, orders}) => ({label: window, values: orders}))}
      />
    </VStack>
  );
}
