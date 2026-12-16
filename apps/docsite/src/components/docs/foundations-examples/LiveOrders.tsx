// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Shows what happens to a selection as a chart receives new data.
 * @input An optional step in a simulated stream of order counts.
 * @output A chart and a summary of what changed and whether the selection stayed.
 * @position Live example in the Layout & interactions guide.
 */

import {useState} from 'react';
import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  referenceLine,
  useChartColors,
} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

const samples = [
  {time: '9:00', orders: 33},
  {time: '9:05', orders: 42},
  {time: '9:10', orders: 36},
  {time: '9:15', orders: 47},
  {time: '9:20', orders: 51},
  {time: '9:25', orders: 44},
];

export type LiveOrdersStep = 0 | 1 | 2;

export default function LiveOrders({
  step: controlledStep,
}: {step?: LiveOrdersStep} = {}) {
  const {neutral} = useChartColors().semantic;
  const [localStep, setLocalStep] = useState<LiveOrdersStep>(0);
  const step = controlledStep ?? localStep;
  const rows = step === 2 ? samples.slice(1) : samples.slice(0, 5);
  const data = rows.map(row =>
    step > 0 && row.time === '9:20' ? {...row, orders: 57} : row,
  );
  const selected = data.find(row => row.time === '9:00');
  const update =
    step === 0
      ? '9:00 is selected: 33 orders.'
      : step === 1
        ? 'The 9:20 count rose from 51 to 57 orders. 9:00 is still selected.'
        : 'A 9:25 reading arrived. 9:00 is now outside the time window, so the selection cleared.';

  return (
    <VStack gap={3}>
      {controlledStep === undefined && (
        <Button
          label={step === 2 ? 'Start over' : 'Simulate update'}
          variant="ghost"
          size="sm"
          onClick={() =>
            setLocalStep(current => (current === 0 ? 1 : current === 1 ? 2 : 0))
          }
        />
      )}
      <Chart
        title="Recent orders"
        subtitle={`West · ${data[0].time}–${data[data.length - 1].time} · Simulated order counts`}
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
                  color: neutral,
                }),
              ]
            : []),
        ]}
      />
      <Text as="div" role="status" type="supporting">
        {update}
      </Text>
    </VStack>
  );
}
