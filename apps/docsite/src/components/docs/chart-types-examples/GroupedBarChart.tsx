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
    previous: 73,
    current: 94,
  },
  {
    product: 'Jackets',
    previous: 73,
    current: 81,
  },
  {
    product: 'Bags',
    previous: 55,
    current: 63,
  },
];

export default function GroupedBarChart() {
  const blues = useChartColors().sequential.blue(5);
  const lastYear = blues[3];
  const thisYear = blues[1];
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders this year and last year"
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
          bar('previous', {
            label: 'Last year',
            group: 'years',
            color: lastYear,
          }),
          bar('current', {label: 'This year', group: 'years', color: thisYear}),
        ]}
      />
    </VStack>
  );
}
