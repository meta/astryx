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
    online: 64,
    store: 30,
  },
  {
    product: 'Jackets',
    online: 47,
    store: 34,
  },
  {
    product: 'Bags',
    online: 36,
    store: 27,
  },
];

export default function StackedBarChart() {
  const blues = useChartColors().sequential.blue(5);
  const items = [
    {key: 'online', label: 'Online', color: blues[1]},
    {key: 'store', label: 'In store', color: blues[3]},
  ];
  return (
    <VStack gap={4} width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders by product and channel"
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
          bar(key, {...item, stack: 'orders'}),
        )}
      />
      <ChartLegend
        items={items.map(({label, color}) => ({label, color, type: 'bar'}))}
      />
    </VStack>
  );
}
