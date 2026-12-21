// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 42},
  {week: 'Jun 8', online: 51},
  {week: 'Jun 15', online: null},
  {week: 'Jun 22', online: 61},
  {week: 'Jun 29', online: 72},
];

export default function LineChart() {
  return (
    <Chart
      title="Weekly online orders"
      subtitle="Orders per week · Weeks of Jun 1–29 · No data for Jun 15"
      data={data}
      xKey="week"
      height={220}
      yDomain={[0, 90]}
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
