// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', placed: 67, shipped: 94},
  {week: 'Jun 8', placed: 73, shipped: 101},
  {week: 'Jun 15', placed: 69, shipped: 92},
  {week: 'Jun 22', placed: 81, shipped: 108},
  {week: 'Jun 29', placed: 76, shipped: 104},
  {week: 'Jul 6', placed: 70, shipped: 102},
  {week: 'Jul 13', placed: 77, shipped: 112},
  {week: 'Jul 20', placed: 74, shipped: 109},
  {week: 'Jul 27', placed: 66, shipped: 95},
  {week: 'Aug 3', placed: 72, shipped: 98},
];

export default function CombinedChart() {
  const series = [
    bar('placed', {label: 'Orders placed'}),
    line('shipped', {label: 'Orders shipped', dots: true}),
  ];
  return (
    <Chart
      title="Orders placed and shipped"
      subtitle="Shipments include orders placed in earlier weeks."
      data={data}
      xKey="week"
      height={220}
      yDomain={[0, 130]}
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
