// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {month: 'Apr', sneakers: 420, jackets: 360, bags: 260, other: 228},
  {month: 'May', sneakers: 390, jackets: 330, bags: 300, other: 238},
  {month: 'Jun', sneakers: 510, jackets: 370, bags: 310, other: 210},
];

const series = [
  line('sneakers', {label: 'Sneakers'}),
  line('jackets', {label: 'Jackets'}),
  line('bags', {label: 'Bags'}),
  line('other', {
    label: 'Other (7 products)',
    color: dataVars['--color-data-neutral'],
  }),
];

export default function ProductSeries() {
  return (
    <Chart
      title="Monthly product sales"
      subtitle="Sample units sold · Sorted by June sales, with Other last"
      data={data}
      xKey="month"
      yDomain={[0, 600]}
      height={220}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      legend
      tooltip
      series={series}
    />
  );
}
