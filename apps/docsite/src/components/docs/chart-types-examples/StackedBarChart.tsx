// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import {useTheme} from '@astryxdesign/core/theme';

const data = [
  {product: 'Sneakers', online: 64, store: 30},
  {product: 'Jackets', online: 47, store: 34},
  {product: 'Bags', online: 36, store: 27},
];

export default function StackedBarChart() {
  const {mode, token} = useTheme();
  const isDark = mode === 'dark';
  const online = token(isDark ? '--color-data-blue-3' : '--color-data-blue-4');
  const store = token(isDark ? '--color-data-blue-1' : '--color-data-blue-3');
  const series = [
    bar('online', {label: 'Online', stack: 'orders', color: online}),
    bar('store', {label: 'In-store', stack: 'orders', color: store}),
  ];

  return (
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
      legend
      tooltip
      series={series}
    />
  );
}
