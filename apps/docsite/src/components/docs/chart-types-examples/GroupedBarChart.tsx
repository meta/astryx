// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';

const data = [
  {product: 'Sneakers', previous: 73, current: 94},
  {product: 'Jackets', previous: 73, current: 81},
  {product: 'Bags', previous: 55, current: 63},
];

export default function GroupedBarChart() {
  const series = [
    bar('previous', {label: 'Last year', group: 'years'}),
    bar('current', {label: 'This year', group: 'years'}),
  ];
  return (
    <Chart
      title="Orders this year and last year"
      subtitle="Average orders per week · Left: last year · Right: this year"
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
