// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Demonstrates zoom independent of filtering.
 * @input A region filter and visible date range.
 * @output A chart with a resettable view and a full-week total.
 * @position Live example in the Layout & interactions guide.
 */

import {useState} from 'react';
import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

const days = [1, 2, 3, 4, 5, 6, 7];
const ordersByRegion = {
  West: [42, 54, 47, 82, 63, 73, 78],
  East: [29, 40, 33, 41, 58, 45, 49],
};
const firstDay = 1;
const lastDay = 7;
const dateLabel = (day: number) => `Jun ${day}`;

export default function OrderRange() {
  const [region, setRegion] = useState<keyof typeof ordersByRegion>('West');
  const [start, setStart] = useState(firstDay);
  const [end, setEnd] = useState(lastDay);
  const orders = ordersByRegion[region];
  const data = days.map((day, index) => ({day, orders: orders[index]}));
  const total = orders.reduce((sum, value) => sum + value, 0);

  return (
    <VStack gap={3} width="min(520px, calc(100vw - 88px))">
      <label>
        Region{' '}
        <select
          value={region}
          onChange={event =>
            setRegion(event.target.value === 'East' ? 'East' : 'West')
          }>
          <option>West</option>
          <option>East</option>
        </select>
      </label>
      <HStack
        gap={3}
        wrap="wrap"
        vAlign="center"
        role="group"
        aria-label="Visible date range">
        <label>
          Start{' '}
          <select
            value={start}
            onChange={event => setStart(Number(event.target.value))}>
            {days
              .filter(day => day < end)
              .map(day => (
                <option key={day} value={day}>
                  {dateLabel(day)}
                </option>
              ))}
          </select>
        </label>
        <label>
          End{' '}
          <select
            value={end}
            onChange={event => setEnd(Number(event.target.value))}>
            {days
              .filter(day => day > start)
              .map(day => (
                <option key={day} value={day}>
                  {dateLabel(day)}
                </option>
              ))}
          </select>
        </label>
        <Button
          variant="secondary"
          size="sm"
          label="Reset zoom"
          onClick={() => {
            setStart(firstDay);
            setEnd(lastDay);
          }}
        />
      </HStack>
      <div role="status">
        <Text as="div" type="supporting">
          Showing {dateLabel(start)}–{end} · {region}
        </Text>
        <Text as="div" type="supporting">
          Full week: {total} orders ({dateLabel(firstDay)}–{lastDay})
        </Text>
      </div>
      <Chart
        title="Daily orders"
        subtitle="Sample order counts"
        data={data}
        xKey="day"
        xDomain={[start, end]}
        yDomain={[0, 100]}
        formatXValue={value => dateLabel(Number(value))}
        height={185}
        margin={{left: 36, right: 24}}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" tickCount={4} />
            <ChartAxis
              position="bottom"
              tickCount={Math.min(4, end - start)}
              formatTick={value => dateLabel(Number(value))}
            />
          </>
        }
        series={[line('orders', {label: 'Orders', dots: true})]}
      />
    </VStack>
  );
}
