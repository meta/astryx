// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  referenceLine,
} from '@astryxdesign/charts';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {
    quarter: 'Q1',
    revenue: 128,
  },
  {
    quarter: 'Q2',
    revenue: 156,
  },
  {
    quarter: 'Q3',
    revenue: 143,
  },
  {
    quarter: 'Q4',
    revenue: 184,
  },
];

export default function Example() {
  return (
    <div style={{width: 'min(560px, calc(100vw - 72px))'}}>
      <Chart
        data={data}
        xKey="quarter"
        title="Compare revenue with a target"
        height={260}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" />
          </>
        }
        series={[
          bar('revenue', {
            label: 'Revenue',
            color: dataVars['--color-data-categorical-blue'],
          }),
          referenceLine({
            y: 150,
            label: 'Target 150',
            color: dataVars['--color-data-neutral'],
          }),
        ]}
      />
    </div>
  );
}
