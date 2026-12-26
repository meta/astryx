// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';

const data = [
  {week: 'May 4', online: 58},
  {week: 'May 11', online: 61},
  {week: 'May 18', online: 59},
  {week: 'May 25', online: 46},
  {week: 'Jun 1', online: 48},
  {week: 'Jun 8', online: 55},
  {week: 'Jun 15', online: null},
  {week: 'Jun 22', online: 61},
  {week: 'Jun 29', online: null},
  {week: 'Jul 6', online: 63},
  {week: 'Jul 13', online: 65},
  {week: 'Jul 20', online: 65},
  {week: 'Jul 27', online: 89},
  {week: 'Aug 3', online: 94},
  {week: 'Aug 10', online: 71},
  {week: 'Aug 17', online: 69},
  {week: 'Aug 24', online: 76},
];

export default function LineChart() {
  return (
    <Chart
      title="Weekly online orders"
      subtitle="Orders per week · Weeks of May 4–Aug 24 · No data for Jun 15 and 29"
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
      series={[line('online', {label: 'Online orders', dots: true})]}
    />
  );
}
