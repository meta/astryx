// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Four weeks of sample orders and a weekly target.
 * @output A line chart with a legend, grouped tooltip, and labeled target.
 * @position Live example in the Data visualization Anatomy guide.
 */

import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  referenceLine,
  useChartColors,
} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 35, store: 23},
  {week: 'Jun 8', online: 47, store: 39},
  {week: 'Jun 15', online: 66, store: 45},
  {week: 'Jun 22', online: 71, store: 59},
];

const target = 80;

export default function ChartAnatomy() {
  const colors = useChartColors();
  const [online, store] = colors.categorical(2);
  const series = [
    line('online', {label: 'Online', color: online, dots: true}),
    line('store', {label: 'In-store', color: store, dots: true}),
    referenceLine({
      y: target,
      label: `Target: ${target} orders`,
      color: colors.semantic.neutral,
    }),
  ];

  return (
    <Chart
      title="Weekly orders by sales channel"
      subtitle={`June 1–28 · Weekly target: ${target} orders per channel`}
      data={data}
      xKey="week"
      yDomain={[0, 100]}
      height={238}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" tickCount={5} />
          <ChartAxis position="bottom" />
        </>
      }
      legend
      tooltip
      series={series}
    />
  );
}
