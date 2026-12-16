// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import {useTheme} from '@astryxdesign/core/theme';

const data = [
  {product: 'Sneakers', previous: 73, current: 94},
  {product: 'Jackets', previous: 73, current: 81},
  {product: 'Bags', previous: 55, current: 63},
];

export default function GroupedBarChart() {
  const {mode, token} = useTheme();
  const isDark = mode === 'dark';
  const lastYear = token(
    isDark ? '--color-data-blue-1' : '--color-data-blue-3',
  );
  const thisYear = token(
    isDark ? '--color-data-blue-3' : '--color-data-blue-5',
  );
  const series = [
    bar('previous', {label: 'Last year', group: 'years', color: lastYear}),
    bar('current', {label: 'This year', group: 'years', color: thisYear}),
  ];
  return (
    <Chart
      title="Orders this year and last year"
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
      series={series}
    />
  );
}
