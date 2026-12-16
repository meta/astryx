// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 42},
  {week: 'Jun 8', online: 51},
  {week: 'Jun 15', online: 47},
  {week: 'Jun 22', online: 61},
  {week: 'Jun 29', online: 72},
  {week: 'Jul 6', online: 70},
  {week: 'Jul 13', online: 83},
  {week: 'Jul 20', online: 79},
  {week: 'Jul 27', online: 60},
  {week: 'Aug 3', online: 64},
];

export default function AreaChart() {
  return (
    <Chart
      title="Online order volume"
      subtitle="Each point shows one week of orders."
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
