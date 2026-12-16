// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';

const data = [
  {week: 'May 4', online: 38},
  {week: 'May 11', online: 47},
  {week: 'May 18', online: 44},
  {week: 'May 25', online: 53},
  {week: 'Jun 1', online: 42},
  {week: 'Jun 8', online: 51},
  {week: 'Jun 15', online: null},
  {week: 'Jun 22', online: 61},
  {week: 'Jun 29', online: null},
  {week: 'Jul 6', online: 68},
  {week: 'Jul 13', online: 76},
  {week: 'Jul 20', online: 69},
  {week: 'Jul 27', online: 81},
  {week: 'Aug 3', online: 74},
  {week: 'Aug 10', online: 88},
  {week: 'Aug 17', online: 84},
  {week: 'Aug 24', online: 91},
];

export default function LineChart() {
  return (
    <Chart
      title="Weekly online orders"
      data={data}
      xKey="week"
      height={220}
      margin={{top: 8}}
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
