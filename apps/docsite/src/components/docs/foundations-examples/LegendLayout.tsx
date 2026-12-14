// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Demonstrates legend placement and its narrow-width fallback.
 * @input A preferred legend position and a wide or narrow preview.
 * @output A chart with identical data and a legend that fits the preview.
 * @position Live example in the Layout & interactions guide.
 */

import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  type LegendPosition,
} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {week: 'Jun 1', online: 70, retail: 58, wholesale: 37, marketplace: 24},
  {week: 'Jun 8', online: 82, retail: 53, wholesale: 44, marketplace: 29},
  {week: 'Jun 15', online: 88, retail: 64, wholesale: 41, marketplace: 35},
];
const series = [
  line('online', {
    label: 'Online store',
    color: dataVars['--color-data-categorical-blue'],
  }),
  line('retail', {
    label: 'Retail stores',
    color: dataVars['--color-data-categorical-orange'],
  }),
  line('wholesale', {
    label: 'Wholesale',
    color: dataVars['--color-data-categorical-purple'],
  }),
  line('marketplace', {
    label: 'Marketplace',
    color: dataVars['--color-data-categorical-green'],
  }),
];

export default function LegendLayout({
  position = 'bottom',
  narrow = false,
}: {position?: LegendPosition; narrow?: boolean} = {}) {
  const movesBelow = narrow && (position === 'start' || position === 'end');

  return (
    <VStack
      gap={3}
      width={
        narrow
          ? 'min(260px, calc(100vw - 88px))'
          : 'min(520px, calc(100vw - 88px))'
      }>
      <Chart
        title="Orders by sales channel"
        subtitle="Sample weekly order counts"
        data={data}
        xKey="week"
        yDomain={[0, 100]}
        height={180}
        margin={{left: 36, right: 18}}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" tickCount={4} />
            <ChartAxis position="bottom" />
          </>
        }
        series={series}
        legend={{position: movesBelow ? 'bottom' : position}}
        tooltip
      />
    </VStack>
  );
}
