// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {quarter: 'Q1', revenue: 128, costs: 82},
  {quarter: 'Q2', revenue: 156, costs: 94},
  {quarter: 'Q3', revenue: 143, costs: 88},
  {quarter: 'Q4', revenue: 184, costs: 102},
];

export default function FoundationsRevenueExample() {
  return (
    <VStack gap={3} width="min(400px, calc(100vw - 64px))">
      <Heading level={3}>Quarterly revenue and costs</Heading>
      <Chart
        data={data}
        xKey="quarter"
        aria-label="Quarterly revenue and costs"
        height={240}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" />
          </>
        }
        legend
        series={[
          bar('revenue', {
            group: 'quarterly-finances',
            label: 'Revenue',
            color: dataVars['--color-data-categorical-blue'],
          }),
          bar('costs', {
            group: 'quarterly-finances',
            label: 'Costs',
            color: dataVars['--color-data-categorical-pink'],
          }),
        ]}
      />
    </VStack>
  );
}
