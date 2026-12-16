// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  percent,
  referenceLine,
} from '@astryxdesign/charts';

// U.S. Census Bureau, via FRED (ECOMPCTSA), seasonally adjusted.
const data = [
  {quarter: 'Q1', share: 0.117},
  {quarter: 'Q2', share: 0.16},
  {quarter: 'Q3', share: 0.145},
  {quarter: 'Q4', share: 0.147},
];

export default function ChartStyling() {
  return (
    <Chart
      title="U.S. retail sales: percent sold online"
      subtitle="Values show the share of total retail sales in 2020."
      data={data}
      xKey="quarter"
      yDomain={[0, 0.2]}
      height={235}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" formatTick={percent} />
        </>
      }
      legend={{position: 'top'}}
      tooltip
      series={[
        line('share', {
          label: 'Percent sold online',
          dots: true,
          formatValue: percent,
        }),
        referenceLine({y: 0.12, label: 'Example target: 12%'}),
      ]}
    />
  );
}
