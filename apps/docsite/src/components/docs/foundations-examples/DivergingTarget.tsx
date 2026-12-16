// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  ChartLegend,
  referenceLine,
} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {department: 'Sales', variance: -15_000},
  {department: 'Marketing', variance: 12_000},
  {department: 'R&D', variance: -8_000},
  {department: 'Operations', variance: 25_000},
  {department: 'HR', variance: 5_000},
];

const under = dataVars['--color-data-shamrock-4'];
const over = dataVars['--color-data-red-4'];
const neutral = dataVars['--color-data-neutral'];

function formatVariance(value: number) {
  if (value === 0) {
    return '$0';
  }
  return `${value < 0 ? '−' : '+'}$${Math.abs(value) / 1_000}k`;
}

export default function DivergingTarget() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Chart
        title="Q3 budget variance by department"
        subtitle="Sample data · Difference from budget in US dollars"
        data={data}
        xKey="department"
        height={240}
        yDomain={[-30_000, 30_000]}
        margin={{left: 94, right: 16}}
        grid={<ChartGrid />}
        axes={
          <>
            <ChartAxis
              position="left"
              formatTick={value =>
                value === 0 ? 'On budget: $0' : formatVariance(Number(value))
              }
            />
            <ChartAxis
              position="bottom"
              showAxisLine={false}
              formatTick={value =>
                value === 'Marketing'
                  ? 'Mktg.'
                  : value === 'Operations'
                    ? 'Ops'
                    : String(value)
              }
            />
          </>
        }
        tooltip
        series={[
          bar('variance', {
            label: 'Budget variance',
            color: datum => (Number(datum.variance) < 0 ? under : over),
            formatValue: value => formatVariance(Number(value)),
          }),
          referenceLine({y: 0, color: neutral}),
        ]}
      />
      <ChartLegend
        items={[
          {label: 'Under budget', color: under, type: 'bar'},
          {label: 'On budget ($0)', color: neutral, type: 'line'},
          {label: 'Over budget', color: over, type: 'bar'},
        ]}
      />
    </VStack>
  );
}
