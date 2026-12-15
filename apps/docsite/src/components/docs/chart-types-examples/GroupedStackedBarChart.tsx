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
    online: 64,
    store: 30,
    previousOnline: 49,
    previousStore: 24,
  },
  {
    product: 'Jackets',
    online: 47,
    store: 34,
    previousOnline: 40,
    previousStore: 33,
  },
  {
    product: 'Bags',
    online: 36,
    store: 27,
    previousOnline: 29,
    previousStore: 26,
  },
];

export default function GroupedStackedBarChart() {
  const [online, store] = useChartColors().categorical(2);
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders by channel and year"
        subtitle="Orders · Left: 2025 · Right: 2026"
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
        legend={{
          items: [
            {label: 'Online', color: online, type: 'bar'},
            {label: 'In store', color: store, type: 'bar'},
          ],
        }}
        series={[
          bar('previousOnline', {
            label: 'Last year · Online',
            group: 'years',
            stack: 'previous',
            color: online,
          }),
          bar('previousStore', {
            label: 'Last year · In store',
            group: 'years',
            stack: 'previous',
            color: store,
          }),
          bar('online', {
            label: 'This year · Online',
            group: 'years',
            stack: 'current',
            color: online,
          }),
          bar('store', {
            label: 'This year · In store',
            group: 'years',
            stack: 'current',
            color: store,
          }),
        ]}
      />
    </VStack>
  );
}
