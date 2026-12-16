// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  referenceLine,
  useChartColors,
} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {
    week: 'Jun 1',
    online: 42,
  },
  {
    week: 'Jun 8',
    online: 51,
  },
  {
    week: 'Jun 15',
    online: 47,
  },
  {
    week: 'Jun 22',
    online: 61,
  },
  {
    week: 'Jun 29',
    online: 72,
  },
];

export default function ReferenceChart() {
  const {sequential} = useChartColors();
  const targetColor = `light-dark(${dataVars['--color-data-purple-5']}, ${dataVars['--color-data-purple-2']})`;
  const rangeColor = sequential.purple(5)[2];
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders against a weekly target"
        subtitle="Orders per week · Near target: 55–65"
        data={data}
        xKey="week"
        height={220}
        yDomain={[0, 100]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={[
          referenceLine({
            y: 55,
            y2: 65,
            color: rangeColor,
            bandOpacity: 0.16,
          }),
          line('online', {label: 'Online orders', dots: true}),
          referenceLine({
            y: 60,
            color: targetColor,
            label: 'Target: 60',
            strokeDasharray: '4 4',
          }),
        ]}
      />
    </VStack>
  );
}
