// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const weeks = ['Jun 1', 'Jun 8', 'Jun 15', 'Jun 22'];
const panels = [
  {
    title: 'West · Checkout requests',
    unit: 'Requests per week',
    values: [390, 470, 430, 520],
    max: 600,
  },
  {
    title: 'East · Checkout requests',
    unit: 'Requests per week',
    values: [210, 240, 290, 260],
    max: 600,
  },
  {
    title: 'Checkout response time',
    unit: 'Median response time (ms)',
    values: [120, 155, 140, 125],
    max: 200,
  },
];

export default function RelatedCharts() {
  return (
    <VStack gap={4} width="min(560px, calc(100vw - 88px))">
      {panels.map(({title, unit, values, max}) => (
        <Chart
          key={title}
          title={title}
          subtitle={unit}
          data={weeks.map((week, index) => ({week, value: values[index]}))}
          xKey="week"
          height={150}
          margin={{left: 50, right: 16}}
          yDomain={[0, max]}
          grid={<ChartGrid horizontal />}
          axes={
            <>
              <ChartAxis position="bottom" />
              <ChartAxis position="left" tickCount={3} />
            </>
          }
          series={[bar('value', {label: unit})]}
          tooltip
        />
      ))}
    </VStack>
  );
}
