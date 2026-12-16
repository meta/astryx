// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar, errorBar} from '@astryxdesign/charts';

const data = [
  {product: 'Sneakers', low: 68, mean: 78, high: 88},
  {product: 'Jackets', low: 51, mean: 62, high: 73},
  {product: 'Bags', low: 45, mean: 53, high: 61},
  {product: 'Boots', low: 52, mean: 67, high: 82},
  {product: 'Hats', low: 40, mean: 46, high: 52},
  {product: 'Socks', low: 65, mean: 71, high: 77},
  {product: 'Belts', low: 29, mean: 38, high: 47},
];

export default function ErrorBarChart() {
  const series = [
    bar('mean', {label: 'Average orders'}),
    errorBar({low: 'low', high: 'high'}),
  ];
  return (
    <Chart
      title="Average orders with error bars"
      subtitle="The error bars show 95% confidence intervals."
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
      series={series}
    />
  );
}
