// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';

const data = [
  {product: 'Sneakers', orders: 94},
  {product: 'Jackets', orders: 81},
  {product: 'Bags', orders: 63},
];

export default function BarChart() {
  return (
    <Chart
      title="Orders by product"
      subtitle="Orders per week"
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
      tooltip
      series={[bar('orders', {label: 'Orders'})]}
    />
  );
}
