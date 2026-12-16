// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {month: 'Jan', profit: -12_000},
  {month: 'Feb', profit: 8_000},
  {month: 'Mar', profit: -4_000},
  {month: 'Apr', profit: 16_000},
  {month: 'May', profit: 12_000},
];

function formatDollars(value: number) {
  if (value === 0) {
    return '$0';
  }
  return `${value < 0 ? '−' : '+'}$${Math.abs(value) / 1_000}k`;
}

export default function DivergingBarChart() {
  const blue = `light-dark(${dataVars['--color-data-blue-4']}, ${dataVars['--color-data-blue-3']})`;
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Monthly profit and loss"
        subtitle="Illustrative data · US dollars"
        data={data}
        xKey="month"
        height={220}
        yDomain={[-20_000, 20_000]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis
              position="left"
              formatTick={value => formatDollars(Number(value))}
            />
            <ChartAxis position="bottom" />
          </>
        }
        tooltip
        series={[
          bar('profit', {
            label: 'Profit or loss',
            color: blue,
            formatValue: value => formatDollars(Number(value)),
          }),
        ]}
      />
    </VStack>
  );
}
