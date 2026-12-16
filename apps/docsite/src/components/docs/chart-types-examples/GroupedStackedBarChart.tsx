// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  bar,
  useChartColors,
} from '@astryxdesign/charts';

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
  const [online, inStore] = useChartColors().categorical(2);
  const series = [
    bar('previousOnline', {
      label: '2025 Online',
      color: online,
      group: 'years',
      stack: 'previous',
    }),
    bar('previousStore', {
      label: '2025 In-store',
      color: inStore,
      group: 'years',
      stack: 'previous',
    }),
    bar('online', {
      label: '2026 Online',
      color: online,
      group: 'years',
      stack: 'current',
    }),
    bar('store', {
      label: '2026 In-store',
      color: inStore,
      group: 'years',
      stack: 'current',
    }),
  ];
  return (
    <Chart
      title="Orders by channel and year"
      subtitle="The left bar shows 2025 and the right bar shows 2026."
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
        position: 'top',
        items: [
          {label: 'Online', color: online, type: 'bar'},
          {label: 'In-store', color: inStore, type: 'bar'},
        ],
      }}
      tooltip
      series={series}
    />
  );
}
