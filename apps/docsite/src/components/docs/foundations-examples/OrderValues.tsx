// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {day: 'Mon', orders: 42},
  {day: 'Tue', orders: 0},
  {day: 'Wed', orders: null},
  {day: 'Thu', orders: 31},
  {day: 'Fri', orders: 49},
];

export default function OrderValues() {
  return (
    <VStack gap={3} width="min(520px, calc(100vw - 80px))">
      <Chart
        title="Daily orders"
        subtitle="Sample counts · Wednesday’s report is unavailable"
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
        series={[line('orders', {label: 'Orders', dots: true})]}
        tooltip
      />
    </VStack>
  );
}
