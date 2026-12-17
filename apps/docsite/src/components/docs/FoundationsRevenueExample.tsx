// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';

const data = [
  {quarter: 'Q1', revenue: 128, costs: 82},
  {quarter: 'Q2', revenue: 156, costs: 94},
  {quarter: 'Q3', revenue: 143, costs: 88},
  {quarter: 'Q4', revenue: 184, costs: 102},
];

export default function FoundationsRevenueExample() {
  return (
    <Chart
      data={data}
      xKey="quarter"
      title="Quarterly revenue and costs"
      height={240}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" />
        </>
      }
      legend
      tooltip
      // Slots 1 and 2: --color-data-categorical-blue, --color-data-categorical-orange.
      series={[
        bar('revenue', {group: 'finances', label: 'Revenue'}),
        bar('costs', {group: 'finances', label: 'Costs'}),
      ]}
    />
  );
}
