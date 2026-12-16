// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {useTheme} from '@astryxdesign/core/theme';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const rows = [
  {window: 'Morning', orders: [24, 32, 29, 39, 52]},
  {window: 'Afternoon', orders: [48, 57, 51, 65, 84]},
  {window: 'Evening', orders: [31, 38, 44, 59, 96]},
];
const data = rows.flatMap(({window, orders}) =>
  orders.map((count, index) => ({day: days[index], window, count})),
);
const domain: [number, number] = [0, 100];

export default function OrdersHeatmap() {
  const {token} = useTheme();
  const colorRange = [
    token('--color-data-yellow-1'),
    token('--color-data-yellow-2'),
    token('--color-data-orange-2'),
    token('--color-data-orange-3'),
    token('--color-data-categorical-orange'),
    token('--color-data-orange-4'),
    token('--color-data-red-4'),
    token('--color-data-red-5'),
  ];

  return (
    <VStack gap={3} width="min(560px, calc(100vw - 72px))">
      <Heading level={3}>Online orders by day and time of day</Heading>
      <Chart
        aria-label="Online orders by day and time of day"
        data={data}
        xKey="day"
        height={230}
        margin={{left: 92}}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" />
          </>
        }
        series={[
          heatmapGL({
            xKey: 'day',
            yKey: 'window',
            valueKey: 'count',
            colorRange,
            domain,
          }),
        ]}
      />
      <VStack gap={1}>
        <div
          aria-hidden="true"
          style={{
            height: 12,
            background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`,
          }}
        />
        <HStack justify="between">
          <Text type="supporting">0 orders</Text>
          <Text type="supporting">50 orders</Text>
          <Text type="supporting">100 orders</Text>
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
