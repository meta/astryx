// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  ChartLegend,
  bar,
  useChartColors,
} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    product: 'Sneakers',
    previous: 73,
    current: 94,
  },
  {
    product: 'Jackets',
    previous: 73,
    current: 81,
  },
  {
    product: 'Bags',
    previous: 55,
    current: 63,
  },
];

export default function GroupedBarChart() {
  const blues = useChartColors().sequential.blue(5);
  const items = [
    {key: 'previous', label: 'Last year', color: blues[3]},
    {key: 'current', label: 'This year', color: blues[1]},
  ];
  return (
    <VStack gap={4} width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders this year and last year"
        data={data}
        xKey="product"
        height={220}
        yDomain={[0, 100]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={items.map(({key, ...item}) =>
          bar(key, {...item, group: 'years'}),
        )}
      />
      <ChartLegend
        items={items.map(({label, color}) => ({label, color, type: 'bar'}))}
      />
    </VStack>
  );
}
