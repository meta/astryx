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
  {month: 'Jan', profit: -12_000},
  {month: 'Feb', profit: 8_000},
  {month: 'Mar', profit: -4_000},
  {month: 'Apr', profit: 16_000},
  {month: 'May', profit: 12_000},
];

const formatDollars = currency();

export default function DivergingBarChart() {
  const {positive, negative} = useChartColors().semantic;
  const series = [
    bar('profit', {
      label: 'Profit or loss',
      color: datum => (Number(datum.profit) < 0 ? negative : positive),
      formatValue: formatDollars,
    }),
  ];
  return (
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
          <ChartAxis position="left" formatTick={formatDollars} />
          <ChartAxis position="bottom" />
        </>
      }
      legend={{
        items: [
          {label: 'Profit', color: positive, type: 'bar'},
          {label: 'Loss', color: negative, type: 'bar'},
        ],
      }}
      tooltip
      series={series}
    />
  );
}
