// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {
    product: 'Sneakers',
    online: 64,
    store: 30,
    previousOnline: 49,
    previousStore: 24,
  },
  {
    product: 'Jackets',
    online: 54,
    store: 26,
    previousOnline: 34,
    previousStore: 46,
  },
  {
    product: 'Bags',
    online: 36,
    store: 27,
    previousOnline: 29,
    previousStore: 26,
  },
];

export default function GroupedStackedBarChart() {
  const online = `light-dark(${dataVars['--color-data-blue-4']}, ${dataVars['--color-data-blue-3']})`;
  const store = `light-dark(${dataVars['--color-data-pink-5']}, ${dataVars['--color-data-pink-3']})`;
  const previousOnline = `light-dark(${dataVars['--color-data-blue-3']}, ${dataVars['--color-data-blue-1']})`;
  const previousStore = `light-dark(${dataVars['--color-data-categorical-pink']}, ${dataVars['--color-data-pink-1']})`;
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders by channel and year"
        subtitle="Left: 2025 · Right: 2026"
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
          bar('previousOnline', {
            label: '2025 Online',
            group: 'years',
            stack: 'previous',
            color: previousOnline,
          }),
          bar('previousStore', {
            label: '2025 In-store',
            group: 'years',
            stack: 'previous',
            color: previousStore,
          }),
          bar('online', {
            label: '2026 Online',
            group: 'years',
            stack: 'current',
            color: online,
          }),
          bar('store', {
            label: '2026 In-store',
            group: 'years',
            stack: 'current',
            color: store,
          }),
        ]}
      />
    </VStack>
  );
}
