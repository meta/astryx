// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';

const data = [
  {day: 'Mon', orders: 42},
  {day: 'Tue', orders: 0},
  {day: 'Wed', orders: null},
  {day: 'Thu', orders: 31},
  {day: 'Fri', orders: 49},
];

export default function OrderValues() {
  return (
    <Chart
      title="Daily orders"
      subtitle="Tuesday had no orders, and Wednesday was not reported."
      data={data}
      xKey="day"
      height={210}
      yDomain={[0, 60]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      series={[
        line('orders', {
          label: 'Orders',
          dots: true,
          formatValue: value => (value == null ? 'No report' : String(value)),
        }),
      ]}
      tooltip
    />
  );
}
