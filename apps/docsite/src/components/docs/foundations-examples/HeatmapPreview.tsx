// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input The heatmap's shared colors, domain, and sample data.
 * @output The live heatmap with a matching scale and exact values.
 * @position Styling guide preview, outside the copyable chart example.
 */

import {HStack, VStack} from '@astryxdesign/core/Layout';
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
      <details>
        <summary>View exact order counts</summary>
        <table>
          <caption>Sample online orders by day and time of day</caption>
          <thead>
            <tr>
              <th scope="col">Time of day</th>
              {days.map(day => (
                <th key={day} scope="col">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({window, orders}) => (
              <tr key={window}>
                <th scope="row">{window}</th>
                {orders.map((count, index) => (
                  <td key={days[index]}>{count}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </VStack>
  );
}
