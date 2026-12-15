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
    online: 54,
    store: 26,
    previousOnline: 34,
    previousStore: 46,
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
  const colors = useChartColors();
  const channelColors = colors.categorical(5);
  const online = channelColors[0];
  const store = channelColors[4];
  const previousOnline = colors.sequential.blue(5)[3];
  const previousStore = colors.sequential.pink(5)[3];
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders by channel and year"
        subtitle="Left: 2025 · Right: 2026"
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
          bar('previousOnline', {
            label: '2025 Online',
            group: 'years',
            stack: 'previous',
            color: previousOnline,
          }),
          bar('previousStore', {
            label: '2025 In store',
            group: 'years',
            stack: 'previous',
            color: previousStore,
          }),
          bar('online', {
            label: '2026 Online',
            group: 'years',
            stack: 'current',
            color: online,
          }),
          bar('store', {
            label: '2026 In store',
            group: 'years',
            stack: 'current',
            color: store,
          }),
        ]}
      />
    </VStack>
  );
}
