// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    week: 'Jun 1',
    online: 42,
  },
  {
    week: 'Jun 8',
    online: 51,
  },
  {
    week: 'Jun 15',
    online: 47,
  },
  {
    week: 'Jun 22',
    online: 61,
  },
  {
    week: 'Jun 29',
    online: 72,
  },
];

export default function AreaChart() {
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Online order volume"
        subtitle="Orders per week"
        data={data}
        xKey="week"
        height={220}
        yDomain={[0, 90]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={[area('online', {label: 'Online orders'})]}
      />
    </VStack>
  );
}
