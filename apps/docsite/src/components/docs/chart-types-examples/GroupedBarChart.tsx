// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  bar,
  useChartColors,
} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    product: 'Sneakers',
    previous: 73,
    current: 94,
  },
  {
    product: 'Jackets',
    previous: 73,
    current: 81,
  },
  {
    product: 'Bags',
    previous: 55,
    current: 63,
  },
];

// A theme text-color outline keeps the bar edges and stack divisions visible
// without replacing the fill colors used to identify each series.
function outlinedBar(...args: Parameters<typeof bar>) {
  const mark = bar(...args);
  const renderBar = mark.render;
  mark.render = (points, context) => (
    <g stroke="var(--color-text-primary)" strokeWidth={1.5}>
      {renderBar(points, context)}
    </g>
  );
  return mark;
}

export default function GroupedBarChart() {
  const blues = useChartColors().sequential.blue(5);
  const lastYear = blues[3];
  const thisYear = blues[1];
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders this year and last year"
        data={data}
        xKey="product"
        height={220}
        yDomain={[0, 100]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        legend
        series={[
          outlinedBar('previous', {
            label: 'Last year',
            group: 'years',
            color: lastYear,
          }),
          outlinedBar('current', {
            label: 'This year',
            group: 'years',
            color: thisYear,
          }),
        ]}
      />
    </VStack>
  );
}
