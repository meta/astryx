// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  band,
  follow,
  line,
} from '@astryxdesign/charts';

const data = [
  {week: 'Jul 6', estimate: 94, low: 84, high: 104},
  {week: 'Jul 13', estimate: 98, low: 89, high: 107},
  {week: 'Jul 20', estimate: 96, low: 85, high: 107},
  {week: 'Jul 27', estimate: 86, low: 73, high: 99},
  {week: 'Aug 3', estimate: 103, low: 91, high: 115},
  {week: 'Aug 10', estimate: 122, low: 105, high: 139},
  {week: 'Aug 17', estimate: 116, low: 101, high: 131},
  {week: 'Aug 24', estimate: 106, low: 96, high: 116},
  {week: 'Aug 31', estimate: 108, low: 100, high: 116},
  {week: 'Sep 7', estimate: 113, low: 102, high: 124},
];

export default function ConfidenceBandChart() {
  const estimate = line('estimate', {label: 'Estimated orders'});
  const series = [
    band({series: follow(estimate), lower: 'low', upper: 'high'}),
    estimate,
  ];
  return (
    <Chart
      title="Estimated orders and confidence band"
      subtitle="The shaded band shows a 95% confidence interval for each week."
      data={data}
      xKey="week"
      height={220}
      yDomain={[0, 150]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      tooltip
      series={series}
    />
  );
}
