// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, dot} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    views: 32,
    orders: 16,
  },
  {
    views: 38,
    orders: 22,
  },
  {
    views: 44,
    orders: 18,
  },
  {
    views: 50,
    orders: 24,
  },
  {
    views: 55,
    orders: 33,
  },
  {
    views: 57,
    orders: 25,
  },
  {
    views: 63,
    orders: 37,
  },
  {
    views: 71,
    orders: 33,
  },
  {
    views: 76,
    orders: 38,
  },
  {
    views: 84,
    orders: 43,
  },
  {
    views: 92,
    orders: 41,
  },
  {
    views: 100,
    orders: 52,
  },
];

export default function ScatterChart() {
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Product views and orders"
        subtitle="Product views (hundreds) · Orders"
        data={data}
        xKey="views"
        xDomain={[20, 110]}
        height={220}
        yDomain={[0, 60]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={[dot('orders', {label: 'Orders'})]}
      />
    </VStack>
  );
}
