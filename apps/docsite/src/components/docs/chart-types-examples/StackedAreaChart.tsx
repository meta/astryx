// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    week: 'Jun 1',
    online: 42,
    store: 25,
  },
  {
    week: 'Jun 8',
    online: 51,
    store: 29,
  },
  {
    week: 'Jun 15',
    online: 47,
    store: 36,
  },
  {
    week: 'Jun 22',
    online: 61,
    store: 37,
  },
  {
    week: 'Jun 29',
    online: 72,
    store: 42,
  },
];

export default function StackedAreaChart() {
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Total order volume by channel"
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
          area('online', {label: 'Online', stack: 'orders', opacity: 0.4}),
          area('store', {label: 'In store', stack: 'orders', opacity: 0.4}),
        ]}
      />
    </VStack>
  );
}
