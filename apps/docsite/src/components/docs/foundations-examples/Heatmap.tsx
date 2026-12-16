// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';
import {useTheme} from '@astryxdesign/core/theme';

export const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const rows = [
  {window: 'Morning', orders: [24, 32, 29, 39, 52]},
  {window: 'Afternoon', orders: [48, 57, 51, 65, 84]},
  {window: 'Evening', orders: [31, 38, 44, 59, 96]},
];
const data = rows.flatMap(({window, orders}) =>
  orders.map((count, index) => ({day: days[index], window, count})),
);
export const domain: [number, number] = [0, 100];

export function useOrderColorRamp() {
  const {token} = useTheme();
  return [
    token('--color-data-yellow-1'),
    token('--color-data-yellow-2'),
    token('--color-data-orange-2'),
    token('--color-data-orange-3'),
    token('--color-data-categorical-orange'),
    token('--color-data-orange-4'),
    token('--color-data-red-4'),
    token('--color-data-red-5'),
  ];
}

export default function OrdersHeatmap() {
  const colorRange = useOrderColorRamp();

  return (
    <Chart
      title="Online orders by day and time of day"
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
  );
}
