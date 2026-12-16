// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  bar,
  currency,
  useChartColors,
} from '@astryxdesign/charts';

const data = [
  {month: 'Jan', gains: 2_000, losses: -12_000},
  {month: 'Feb', gains: 4_000, losses: -9_000},
  {month: 'Mar', gains: 14_000, losses: -6_000},
  {month: 'Apr', gains: 5_000, losses: -8_000},
];

const formatDollars = currency();

export default function DivergingBarChart() {
  const {positive, negative} = useChartColors().semantic;
  const series = [
    bar('gains', {label: 'Gains', color: positive, formatValue: formatDollars}),
    bar('losses', {
      label: 'Losses',
      color: negative,
      formatValue: formatDollars,
    }),
  ];
  return (
    <Chart
      title="Monthly gains and losses"
      subtitle="Gains appear above zero and losses appear below it."
      data={data}
      xKey="month"
      height={220}
      yDomain={[-16_000, 16_000]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" formatTick={formatDollars} />
          <ChartAxis position="bottom" />
        </>
      }
      legend={{position: 'top'}}
      tooltip
      series={series}
    />
  );
}
