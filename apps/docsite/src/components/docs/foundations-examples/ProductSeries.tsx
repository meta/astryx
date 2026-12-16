// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {month: 'Jul', sneakers: 318, jackets: 276, bags: 205, other: 194},
  {month: 'Aug', sneakers: 364, jackets: 285, bags: 218, other: 211},
  {month: 'Sep', sneakers: 345, jackets: 322, bags: 242, other: 220},
  {month: 'Oct', sneakers: 392, jackets: 351, bags: 249, other: 231},
  {month: 'Nov', sneakers: 468, jackets: 394, bags: 301, other: 252},
  {month: 'Dec', sneakers: 534, jackets: 436, bags: 356, other: 281},
  {month: 'Jan', sneakers: 367, jackets: 353, bags: 262, other: 236},
  {month: 'Feb', sneakers: 349, jackets: 310, bags: 247, other: 216},
  {month: 'Mar', sneakers: 405, jackets: 342, bags: 271, other: 224},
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
      subtitle="Products are ranked by June units sold, with Other shown last."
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
      legend={{position: 'top'}}
      tooltip
      series={series}
    />
  );
}
