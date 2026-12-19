// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 53},
  {week: 'Jun 8', online: 56},
  {week: 'Jun 15', online: 54},
  {week: 'Jun 22', online: 39},
  {week: 'Jun 29', online: 46},
  {week: 'Jul 6', online: 76},
  {week: 'Jul 13', online: 83},
  {week: 'Jul 20', online: 80},
  {week: 'Jul 27', online: 64},
  {week: 'Aug 3', online: 67},
];

export default function AreaChart() {
  return (
    <Chart
      title="Online order volume"
      subtitle="Orders per week · Weeks of Jun 1–Aug 3"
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
      series={[area('online', {label: 'Online orders'})]}
    />
  );
}
