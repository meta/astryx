// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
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
  const online = blues[1];
  const store = blues[3];
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders by product and channel"
        subtitle="Orders"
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
        legend
        series={[
          bar('online', {label: 'Online', stack: 'orders', color: online}),
          bar('store', {label: 'In store', stack: 'orders', color: store}),
        ]}
      />
    </VStack>
  );
}
