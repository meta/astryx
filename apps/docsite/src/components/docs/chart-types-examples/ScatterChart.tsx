// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, dot} from '@astryxdesign/charts';

const data = [
  {views: 29, orders: 15},
  {views: 36, orders: 20},
  {views: 39, orders: 11},
  {views: 45, orders: 27},
  {views: 50, orders: 16},
  {views: 53, orders: 31},
  {views: 58, orders: 24},
  {views: 64, orders: 39},
  {views: 67, orders: 22},
  {views: 73, orders: 35},
  {views: 76, orders: 48},
  {views: 84, orders: 32},
  {views: 87, orders: 42},
  {views: 95, orders: 52},
  {views: 102, orders: 46},
];

export default function ScatterChart() {
  return (
    <Chart
      title="Product views and orders"
      subtitle="Product views are measured in hundreds."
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
      tooltip
      series={[dot('orders', {label: 'Orders'})]}
    />
  );
}
