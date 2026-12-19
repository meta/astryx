// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {week: 'May 4', orders: 58},
  {week: 'May 11', orders: 61},
  {week: 'May 18', orders: 59},
  {week: 'May 25', orders: 46},
  {week: 'Jun 1', orders: 48},
  {week: 'Jun 8', orders: 0},
  {week: 'Jun 15', orders: null},
  {week: 'Jun 22', orders: 61},
  {week: 'Jun 29', orders: null},
  {week: 'Jul 6', orders: 63},
  {week: 'Jul 13', orders: 65},
  {week: 'Jul 20', orders: 65},
  {week: 'Jul 27', orders: 89},
  {week: 'Aug 3', orders: 94},
  {week: 'Aug 10', orders: 71},
  {week: 'Aug 17', orders: 69},
  {week: 'Aug 24', orders: 76},
];

const formatOrders = (value: unknown) =>
  value == null ? 'No data' : String(value);

export default function OrderValues() {
  return (
    <VStack gap={3}>
      <Chart
        title="Weekly orders"
        subtitle="Weeks of May 4–Aug 24 · Jun 8: 0 orders · Jun 15 and 29: no data"
        data={data}
        xKey="week"
        height={210}
        yDomain={[0, 100]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={[
          line('orders', {
            label: 'Orders',
            dots: true,
            formatValue: formatOrders,
          }),
        ]}
        tooltip
      />
      <details>
        <summary>View counts</summary>
        <table>
          <caption>Weekly orders</caption>
          <thead>
            <tr>
              <th scope="col">Week</th>
              <th scope="col">Orders</th>
            </tr>
          </thead>
          <tbody>
            {data.map(({week, orders}) => (
              <tr key={week}>
                <th scope="row">{week}</th>
                <td>{formatOrders(orders)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </VStack>
  );
}
