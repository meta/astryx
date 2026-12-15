// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar, errorBar} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    product: 'Sneakers',
    low: 68,
    mean: 78,
    high: 88,
  },
  {
    product: 'Jackets',
    low: 51,
    mean: 62,
    high: 73,
  },
  {
    product: 'Bags',
    low: 45,
    mean: 53,
    high: 61,
  },
];

export default function ErrorBarChart() {
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Average orders with error bars"
        subtitle="Orders · 95% confidence intervals"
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
        series={[
          bar('mean', {label: 'Average orders'}),
          errorBar({low: 'low', high: 'high'}),
        ]}
      />
    </VStack>
  );
}
