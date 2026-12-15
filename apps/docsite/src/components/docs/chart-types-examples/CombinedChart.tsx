// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    week: 'Jun 1',
    placed: 67,
    shipped: 68,
  },
  {
    week: 'Jun 8',
    placed: 80,
    shipped: 74,
  },
  {
    week: 'Jun 15',
    placed: 83,
    shipped: 78,
  },
  {
    week: 'Jun 22',
    placed: 98,
    shipped: 83,
  },
  {
    week: 'Jun 29',
    placed: 114,
    shipped: 93,
  },
];

export default function CombinedChart() {
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders placed and shipped"
        subtitle="Orders per week"
        data={data}
        xKey="week"
        height={220}
        yDomain={[0, 130]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        legend
        series={[
          bar('placed', {label: 'Orders placed'}),
          line('shipped', {label: 'Orders shipped', dots: true}),
        ]}
      />
    </VStack>
  );
}
