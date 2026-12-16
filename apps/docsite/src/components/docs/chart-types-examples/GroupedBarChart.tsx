// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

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

export default function GroupedBarChart() {
  const lastYear = `light-dark(${dataVars['--color-data-blue-3']}, ${dataVars['--color-data-blue-1']})`;
  const thisYear = `light-dark(${dataVars['--color-data-blue-5']}, ${dataVars['--color-data-blue-3']})`;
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
          bar('previous', {
            label: 'Last year',
            group: 'years',
            color: lastYear,
          }),
          bar('current', {
            label: 'This year',
            group: 'years',
            color: thisYear,
          }),
        ]}
      />
    </VStack>
  );
}
