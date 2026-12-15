// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';

const states = [
  'Initial loading',
  'No data',
  'No matching results',
  'Error',
  'Refreshing',
  'Partial data',
] as const;
export type OrderChartState = (typeof states)[number];
const orders = [
  {day: 'Mon', orders: 42},
  {day: 'Tue', orders: 58},
  {day: 'Wed', orders: 64},
  {day: 'Thu', orders: 61},
  {day: 'Fri', orders: 76},
];

export default function OrderStates({
  initialState = 'Initial loading',
  onRetry,
}: {initialState?: OrderChartState; onRetry?: () => void} = {}) {
  const [state, setState] = useState(initialState);
  const [filtered, setFiltered] = useState(true);
  // The status region mounts empty, so a screen reader announces each change.
  const [announcement, setAnnouncement] = useState('');
  const noResults = state === 'No matching results' && filtered;
  const chart =
    state === 'Refreshing' ||
    state === 'Partial data' ||
    (state === 'No matching results' && !filtered);
  const partial = state === 'Partial data';
  const message =
    state === 'Initial loading'
      ? 'Loading weekly orders…'
      : state === 'No data'
        ? 'No orders were recorded for this week.'
        : noResults
          ? 'No orders match Region: West.'
          : state === 'Error'
            ? 'Couldn’t load weekly orders.'
            : state === 'Refreshing'
              ? 'Updating · last updated 3:42 PM UTC'
              : partial
                ? 'Wednesday’s order data is unavailable.'
                : 'Showing all regions.';
  return (
    <VStack gap={3} width="min(560px, calc(100vw - 80px))">
      <Card padding={4}>
        <VStack gap={2} minHeight={240}>
          <Text weight="semibold">Weekly orders</Text>
          <Text type="supporting">
            Jun 1–5 · {noResults ? 'Region: West' : 'All regions'} · Sample data
          </Text>
          <Text>{message}</Text>
          <VisuallyHidden role="status">{announcement}</VisuallyHidden>
          {noResults && (
            <Button
              label="Clear filters"
              onClick={() => {
                setFiltered(false);
                setAnnouncement('Showing all regions.');
              }}
            />
          )}
          {state === 'Error' && (
            <Button
              label="Retry"
              onClick={() => {
                setState('Initial loading');
                setAnnouncement('Loading weekly orders…');
                onRetry?.();
              }}
            />
          )}
          {chart && (
            <Chart
              title="Orders by day"
              data={
                partial
                  ? orders.map(row =>
                      row.day === 'Wed' ? {...row, orders: null} : row,
                    )
                  : orders
              }
              xKey="day"
              yDomain={[0, 100]}
              height={175}
              axes={
                <>
                  <ChartAxis position="left" />
                  <ChartAxis position="bottom" />
                </>
              }
              grid={<ChartGrid horizontal />}
              series={[line('orders', {label: 'Orders', dots: true})]}
            />
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
