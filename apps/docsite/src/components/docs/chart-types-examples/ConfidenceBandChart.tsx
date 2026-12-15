// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  band,
  follow,
  line,
} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {
    week: 'Jul 6',
    estimate: 92,
    low: 83,
    high: 101,
  },
  {
    week: 'Jul 13',
    estimate: 101,
    low: 88,
    high: 114,
  },
  {
    week: 'Jul 20',
    estimate: 110,
    low: 94,
    high: 126,
  },
  {
    week: 'Jul 27',
    estimate: 117,
    low: 97,
    high: 137,
  },
];

export default function ConfidenceBandChart() {
  const estimate = line('estimate', {label: 'Estimated orders'});
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Estimated orders and confidence band"
        subtitle="Orders per week · Pointwise 95% confidence band"
        data={data}
        xKey="week"
        height={220}
        yDomain={[0, 150]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={[
          band({series: follow(estimate), lower: 'low', upper: 'high'}),
          estimate,
        ]}
      />
    </VStack>
  );
}
