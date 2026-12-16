// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 42, store: 25},
  {week: 'Jun 8', online: 51, store: 29},
  {week: 'Jun 15', online: 47, store: 36},
  {week: 'Jun 22', online: 61, store: 37},
  {week: 'Jun 29', online: 72, store: 42},
  {week: 'Jul 6', online: 70, store: 39},
  {week: 'Jul 13', online: 83, store: 41},
  {week: 'Jul 20', online: 79, store: 35},
  {week: 'Jul 27', online: 60, store: 47},
  {week: 'Aug 3', online: 64, store: 46},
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
