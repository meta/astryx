// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {week: 'Jun 1', west: 390, east: 210, responseTime: 120},
  {week: 'Jun 8', west: 470, east: 240, responseTime: 155},
  {week: 'Jun 15', west: 430, east: 290, responseTime: 140},
  {week: 'Jun 22', west: 520, east: 260, responseTime: 125},
];
const panels = [
  {
    title: 'West · Checkout requests',
    subtitle: 'Each bar shows one week of requests.',
    unit: 'Requests per week',
    key: 'west',
    max: 600,
  },
  {
    title: 'East · Checkout requests',
    subtitle: 'Each bar shows one week of requests.',
    unit: 'Requests per week',
    key: 'east',
    max: 600,
  },
  {
    title: 'Checkout response time',
    subtitle: 'Weekly medians are measured in milliseconds.',
    unit: 'Median response time (ms)',
    key: 'responseTime',
    max: 200,
  },
];

export default function RelatedCharts() {
  return (
    <VStack gap={4}>
      {panels.map(({title, subtitle, unit, key, max}) => (
        <Chart
          key={title}
          title={title}
          subtitle={subtitle}
          data={data}
          xKey="week"
          height={150}
          yDomain={[0, max]}
          grid={<ChartGrid horizontal />}
          axes={
            <>
              <ChartAxis position="bottom" />
              <ChartAxis position="left" />
            </>
          }
          series={[bar(key, {label: unit})]}
          tooltip
        />
      ))}
    </VStack>
  );
}
