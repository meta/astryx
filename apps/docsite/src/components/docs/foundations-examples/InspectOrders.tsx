// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

const data = [
  {day: 'Mon', online: 42, store: 30},
  {day: 'Tue', online: 58, store: 34},
  {day: 'Wed', online: 64, store: 41},
];

export default function InspectOrders() {
  const [day, setDay] = useState('Tue');
  const selected = data.find(row => row.day === day);
  return (
    <VStack gap={3} width="min(540px, calc(100vw - 80px))">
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
        series={[
          bar('online', {label: 'Online'}),
          bar('store', {label: 'In-store'}),
        ]}
        legend
        tooltip
      />
      <label>
        Inspect a day{' '}
        <select value={day} onChange={event => setDay(event.target.value)}>
          {data.map(row => (
            <option key={row.day}>{row.day}</option>
          ))}
        </select>
      </label>
      <p role="status">
        {selected
          ? `${selected.day}: ${selected.online} online orders and ${selected.store} in-store orders.`
          : ''}
      </p>
    </VStack>
  );
}
