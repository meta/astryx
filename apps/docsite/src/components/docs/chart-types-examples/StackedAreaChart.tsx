// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 53, store: 28},
  {week: 'Jun 8', online: 56, store: 38},
  {week: 'Jun 15', online: 54, store: 30},
  {week: 'Jun 22', online: 39, store: 31},
  {week: 'Jun 29', online: 46, store: 49},
  {week: 'Jul 6', online: 76, store: 24},
  {week: 'Jul 13', online: 83, store: 38},
  {week: 'Jul 20', online: 80, store: 29},
  {week: 'Jul 27', online: 64, store: 52},
  {week: 'Aug 3', online: 67, store: 36},
];

export default function StackedAreaChart() {
  const series = [
    area('online', {label: 'Online', stack: 'orders', opacity: 0.4}),
    area('store', {label: 'In-store', stack: 'orders', opacity: 0.4}),
  ];
  return (
    <Chart
      title="Total order volume by channel"
      subtitle="Each point shows one week of orders."
      data={data}
      xKey="week"
      height={220}
      yDomain={[0, 140]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      legend={{position: 'top'}}
      tooltip
      series={series}
    />
  );
}
