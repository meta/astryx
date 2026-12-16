// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';

const data = [
  {product: 'Sneakers', online: 64, store: 30},
  {product: 'Jackets', online: 47, store: 34},
  {product: 'Bags', online: 36, store: 27},
];

export default function StackedBarChart() {
  const series = [
    bar('online', {label: 'Online', stack: 'orders'}),
    bar('store', {label: 'In-store', stack: 'orders'}),
  ];

  return (
    <Chart
      title="Orders by product and channel"
      subtitle="Each bar shows how many orders came from each channel."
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
      legend={{position: 'top'}}
      tooltip
      series={series}
    />
  );
}
