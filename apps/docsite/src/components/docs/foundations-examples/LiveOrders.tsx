// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Shows what happens to a selection as a chart receives new data.
 * @input A region and an optional selected time.
 * @output A manually refreshed chart and a summary of the selection.
 * @position Live example in the Layout & interactions guide.
 */

import {useState} from 'react';
import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  referenceLine,
} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

const samples = [
  {time: '9:00', West: 33, East: 24},
  {time: '9:05', West: 42, East: 31},
  {time: '9:10', West: 36, East: 26},
  {time: '9:15', West: 47, East: 36},
  {time: '9:20', West: 51, East: 39},
  {time: '9:25', West: 44, East: 34},
];

export type OrderRegion = 'West' | 'East';

export default function LiveOrders({
  region: controlledRegion,
  onRegionChange,
  initialUpdate = '',
}: {
  region?: OrderRegion;
  onRegionChange?: (region: OrderRegion) => void;
  initialUpdate?: string;
} = {}) {
  const [localRegion, setLocalRegion] = useState<OrderRegion>('West');
  const region = controlledRegion ?? localRegion;
  const setRegion = onRegionChange ?? setLocalRegion;
  const [step, setStep] = useState(0);
  const [selection, setSelection] = useState('9:00');
  const [update, setUpdate] = useState(initialUpdate);
  const rows = step === 2 ? samples.slice(1) : samples.slice(0, 5);
  const data = rows.map(row => ({
    time: row.time,
    orders: step > 0 && row.time === '9:20' ? row[region] + 6 : row[region],
  }));
  const selected = data.find(row => row.time === selection);

  function refresh() {
    if (step === 0) {
      setStep(1);
      setUpdate(
        'Updated the 9:20 count. The time window and selection are unchanged.',
      );
    } else if (step === 1) {
      setStep(2);
      if (selection === '9:00') {
        setSelection('');
        setUpdate('9:00 left the visible window. Its selection was cleared.');
      } else {
        setUpdate('Added the 9:25 reading.');
      }
    }
  }

  return (
    <VStack gap={3} width="min(520px, calc(100vw - 88px))">
      <HStack gap={4} wrap="wrap" vAlign="center">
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
        <label>
          Selected time{' '}
          <select
            value={selection}
            onChange={event => setSelection(event.target.value)}>
            <option value="">No selection</option>
            {data.map(({time}) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </label>
        <Button
          variant="secondary"
          size="sm"
          label="Refresh"
          onClick={refresh}
          aria-disabled={step === 2}
        />
      </HStack>
      <Chart
        title="Recent orders"
        subtitle={`${region} · ${data[0].time}–${data[data.length - 1].time} · Sample order counts`}
        data={data}
        xKey="time"
        yDomain={[0, 60]}
        height={185}
        margin={{left: 36, right: 20}}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" tickCount={3} />
            <ChartAxis position="bottom" />
          </>
        }
        series={[
          line('orders', {label: 'Orders', dots: true}),
          ...(selected
            ? [
                referenceLine({
                  x: selected.time,
                  color: 'var(--color-data-neutral)',
                }),
              ]
            : []),
        ]}
        tooltip
      />
      <Text as="div" type="supporting">
        {selected
          ? `Selected: ${selected.time} · ${selected.orders} orders`
          : 'No time selected.'}
      </Text>
      <Text as="div" role="status" type="supporting">
        {update}
      </Text>
    </VStack>
  );
}
