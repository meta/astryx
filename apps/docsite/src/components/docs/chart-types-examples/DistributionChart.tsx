// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, dot} from '@astryxdesign/charts';

const data = [
  {
    method: 'Standard',
    days: 2,
  },
  {
    method: 'Standard',
    days: 3,
  },
  {
    method: 'Standard',
    days: 3,
  },
  {
    method: 'Standard',
    days: 4,
  },
  {
    method: 'Standard',
    days: 4,
  },
  {
    method: 'Standard',
    days: 5,
  },
  {
    method: 'Express',
    days: 1,
  },
  {
    method: 'Express',
    days: 1,
  },
  {
    method: 'Express',
    days: 2,
  },
  {
    method: 'Express',
    days: 2,
  },
  {
    method: 'Express',
    days: 2,
  },
  {
    method: 'Express',
    days: 3,
  },
  {
    method: 'Pickup',
    days: 0,
  },
  {
    method: 'Pickup',
    days: 0,
  },
  {
    method: 'Pickup',
    days: 1,
  },
  {
    method: 'Pickup',
    days: 1,
  },
  {
    method: 'Pickup',
    days: 2,
  },
  {
    method: 'Pickup',
    days: 2,
  },
];

export default function DistributionChart() {
  return (
    <Chart
      title="Delivery times by shipping method"
      subtitle="Days from order to delivery"
      data={data}
      xKey="method"
      height={220}
      yDomain={[0, 6]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      series={[dot('days', {label: 'Days to delivery', dodge: true})]}
    />
  );
}
