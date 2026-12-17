// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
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
  // Each stop is darker than the one before it in light and dark mode.
  const colorRange = [
    token('--color-data-yellow-1'),
    token('--color-data-orange-2'),
    token('--color-data-orange-3'),
    token('--color-data-red-4'),
    token('--color-data-red-5'),
  ];
  const [min, max] = domain;

  return (
    <VStack gap={3}>
      <Chart
        title="Online orders by day and time of day"
        subtitle="Orders per time window · Mon–Fri · Sample counts"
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
      {/* The plot keeps its left-to-right order in every reading direction, so its scale does too. */}
      <div dir="ltr">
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
      </div>
      <details>
        <summary>View exact order counts</summary>
        <table>
          <caption>Online orders by day and time of day</caption>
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
