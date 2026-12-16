// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';

const data = [
  {day: 'Mon', online: 42, store: 30},
  {day: 'Tue', online: 58, store: 34},
  {day: 'Wed', online: 64, store: 41},
];

const series = [
  bar('online', {label: 'Online', group: 'channels'}),
  bar('store', {label: 'In-store', group: 'channels'}),
];

export default function InspectOrders() {
  return (
    <Chart
      title="Orders by sales channel"
      subtitle="The chart shows sample orders by day."
      data={data}
      xKey="day"
      height={200}
      yDomain={[0, 80]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      series={series}
      legend={{position: 'top'}}
      tooltip
    />
  );
}
