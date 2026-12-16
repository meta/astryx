// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  bar,
  Chart,
  ChartAxis,
  ChartLegend,
  referenceLine,
} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const budget = 40_000;
const data = [
  {month: 'Jan', spending: 32_500},
  {month: 'Feb', spending: 46_000},
  {month: 'Mar', spending: 37_500},
  {month: 'Apr', spending: 52_000},
  {month: 'May', spending: 43_000},
];

const under = dataVars['--color-data-shamrock-4'];
const over = dataVars['--color-data-red-4'];
const neutral = dataVars['--color-data-neutral'];
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export default function DivergingTarget() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Chart
        title="Monthly project spending"
        subtitle="Illustrative data · $40,000 monthly budget"
        data={data}
        xKey="month"
        height={240}
        yDomain={[0, 60_000]}
        margin={{left: 94, right: 16}}
        axes={
          <>
            <ChartAxis
              position="left"
              formatTick={value =>
                value === budget
                  ? 'Budget: $40k'
                  : value === 0
                    ? '$0'
                    : `$${Number(value) / 1_000}k`
              }
            />
            <ChartAxis position="bottom" />
          </>
        }
        tooltip
        series={[
          bar('spending', {
            label: 'Spending',
            color: datum => (Number(datum.spending) <= budget ? under : over),
            formatValue: value => dollars.format(Number(value)),
          }),
          referenceLine({y: budget, color: neutral}),
        ]}
      />
      <ChartLegend
        items={[
          {label: 'At or under budget', color: under, type: 'bar'},
          {label: 'Over budget', color: over, type: 'bar'},
        ]}
      />
    </VStack>
  );
}
