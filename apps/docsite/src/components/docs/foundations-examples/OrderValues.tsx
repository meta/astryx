// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {day: 'Mon', orders: 42},
  {day: 'Tue', orders: 0},
  {day: 'Wed', orders: null},
  {day: 'Thu', orders: 31},
  {day: 'Fri', orders: 49},
];

const formatOrders = (value: unknown) =>
  value == null ? 'No report' : String(value);

export default function OrderValues() {
  return (
    <VStack gap={3}>
      <Chart
        title="Daily orders"
        subtitle="Tuesday: 0 orders · Wednesday: no report"
        data={data}
        xKey="day"
        height={210}
        yDomain={[0, 60]}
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
          <caption>Daily orders</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Orders</th>
            </tr>
          </thead>
          <tbody>
            {data.map(({day, orders}) => (
              <tr key={day}>
                <th scope="row">{day}</th>
                <td>{formatOrders(orders)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </VStack>
  );
}
