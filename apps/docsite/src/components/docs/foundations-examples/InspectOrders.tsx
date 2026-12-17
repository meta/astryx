// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {day: 'Mon', online: 42, store: 30},
  {day: 'Tue', online: 58, store: 34},
  {day: 'Wed', online: 64, store: 41},
];

const series = [
  bar('online', {label: 'Online', group: 'channels'}),
  bar('store', {label: 'In-store', group: 'channels'}),
];

export default function InspectOrders() {
  return (
    <VStack gap={3}>
      <Chart
        title="Orders by sales channel"
        subtitle="Sample order counts"
        data={data}
        xKey="day"
        height={200}
        yDomain={[0, 80]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={series}
        legend
        tooltip
      />
      <details>
        <summary>View counts</summary>
        <table>
          <caption>Orders by sales channel</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Online</th>
              <th scope="col">In-store</th>
            </tr>
          </thead>
          <tbody>
            {data.map(({day, online, store}) => (
              <tr key={day}>
                <th scope="row">{day}</th>
                <td>{online}</td>
                <td>{store}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </VStack>
  );
}
