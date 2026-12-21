// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  referenceLine,
} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 42},
  {week: 'Jun 8', online: 51},
  {week: 'Jun 15', online: 47},
  {week: 'Jun 22', online: 61},
  {week: 'Jun 29', online: 72},
];

export default function ReferenceChart() {
  const series = [
    referenceLine({y: 55, y2: 65}),
    line('online', {label: 'Online orders', dots: true}),
    referenceLine({y: 60, label: 'Target: 60'}),
  ];
  return (
    <Chart
      title="Orders against a weekly target"
      subtitle="Orders per week · Weeks of Jun 1–29 · Near target: 55–65"
      data={data}
      xKey="week"
      height={220}
      yDomain={[0, 100]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      tooltip
      series={series}
    />
  );
}
