// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Four weeks of sample orders and a weekly target.
 * @output A line chart with a legend, grouped tooltip, and labeled target.
 * @position Live example in the Data visualization Anatomy guide.
 */

import * as stylex from '@stylexjs/stylex';
import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  referenceLine,
  useChartColors,
} from '@astryxdesign/charts';
import {useRef} from 'react';
import {AnatomyAnnotations} from './AnatomyAnnotations';

const styles = stylex.create({
  chart: {position: 'relative'},
});

const title = 'Weekly orders by sales channel';

const data = [
  {week: 'Jun 1', online: 35, store: 23},
  {week: 'Jun 8', online: 47, store: 39},
  {week: 'Jun 15', online: 66, store: 45},
  {week: 'Jun 22', online: 71, store: 59},
];

const target = 80;
const subtitle = `From June 1 to 28, the target was ${target} orders per channel each week.`;

export default function ChartAnatomy() {
  const chartRef = useRef<HTMLDivElement>(null);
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
      ref={chartRef}
      xstyle={styles.chart}
      title={title}
      subtitle={subtitle}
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
      legend={{position: 'top'}}
      tooltip
      series={series}>
      <AnatomyAnnotations
        hostRef={chartRef}
        title={title}
        subtitle={subtitle}
        target={target}
      />
    </Chart>
  );
}
