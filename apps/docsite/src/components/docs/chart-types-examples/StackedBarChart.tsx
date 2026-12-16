// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {
    product: 'Sneakers',
    online: 64,
    store: 30,
  },
  {
    product: 'Jackets',
    online: 47,
    store: 34,
  },
  {
    product: 'Bags',
    online: 36,
    store: 27,
  },
];

const columns: TableColumn<(typeof data)[number]>[] = [
  {key: 'product', header: 'Product'},
  {key: 'online', header: 'Online', align: 'end'},
  {key: 'store', header: 'In-store', align: 'end'},
];

export default function StackedBarChart() {
  const online = `light-dark(${dataVars['--color-data-blue-4']}, ${dataVars['--color-data-blue-3']})`;
  const store = `light-dark(${dataVars['--color-data-blue-3']}, ${dataVars['--color-data-blue-1']})`;
  return (
    <VStack width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders by product and channel"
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
          bar('online', {
            label: 'Online',
            stack: 'orders',
            color: online,
          }),
          bar('store', {
            label: 'In-store',
            stack: 'orders',
            color: store,
          }),
        ]}
      />
      <Table
        aria-label="Order counts by product and channel"
        columns={columns}
        data={data}
        density="compact"
        idKey="product"
      />
    </VStack>
  );
}
