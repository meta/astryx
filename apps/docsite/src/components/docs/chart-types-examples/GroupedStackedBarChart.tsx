// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';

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
  const series = [
    bar('previousOnline', {
      label: '2025 Online',
      group: 'years',
      stack: 'previous',
    }),
    bar('previousStore', {
      label: '2025 In-store',
      group: 'years',
      stack: 'previous',
    }),
    bar('online', {
      label: '2026 Online',
      group: 'years',
      stack: 'current',
    }),
    bar('store', {
      label: '2026 In-store',
      group: 'years',
      stack: 'current',
    }),
  ];
  return (
    <Chart
      title="Orders by channel and year"
      subtitle="Average orders per week · Left: 2025 · Right: 2026"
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
