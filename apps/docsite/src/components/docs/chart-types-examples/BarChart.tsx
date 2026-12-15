// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    product: 'Sneakers',
    orders: 94,
  },
  {
    product: 'Jackets',
    orders: 81,
  },
  {
    product: 'Bags',
    orders: 63,
  },
];

export default function BarChart() {
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders by product"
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
        series={[bar('orders', {label: 'Orders'})]}
      />
    </VStack>
  );
}
