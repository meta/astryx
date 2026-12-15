// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {CircleX, Inbox} from 'lucide-react';
import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {VStack} from '@astryxdesign/core/Layout';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';

export type OrderChartState =
  | 'Initial loading'
  | 'No data'
  | 'No matching results'
  | 'Error'
  | 'Refreshing'
  | 'Partial data';
const chartHeight = 175;
const styles = stylex.create({
  plotPlaceholder: {flexGrow: 1},
  status: {position: {default: 'static', ':empty': 'absolute'}},
});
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
  const [retrying, setRetrying] = useState(false);
  const noResults = state === 'No matching results' && filtered;
  const chart =
    state === 'Refreshing' ||
    state === 'Partial data' ||
    (state === 'No matching results' && !filtered);
  const partial = state === 'Partial data';
  const title = 'Weekly orders';
  const subtitle = noResults
    ? 'This view covers June 1–5 for the West region.'
    : 'This view covers June 1–5 across all regions.';

  return (
    <VStack gap={3} width="min(560px, calc(100vw - 80px))">
      <Card padding={4}>
        <VStack gap={4} minHeight={280}>
          {chart ? (
            <Chart
              title={title}
              subtitle={subtitle}
              data={
                partial
                  ? orders.map(row =>
                      row.day === 'Wed' ? {...row, orders: null} : row,
                    )
                  : orders
              }
              xKey="day"
              yDomain={[0, 100]}
              height={chartHeight}
              axes={
                <>
                  <ChartAxis position="left" />
                  <ChartAxis position="bottom" />
                </>
              }
              grid={<ChartGrid horizontal />}
              series={[line('orders', {label: 'Orders', dots: true})]}
            />
          ) : (
            <div>
              <Text type="body" weight="semibold" display="block">
                {title}
              </Text>
              <Text type="supporting" display="block">
                {subtitle}
              </Text>
            </div>
          )}
          {state === 'Initial loading' && (
            <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>
              <Spinner
                label="Loading weekly orders…"
                aria-label="Loading weekly orders"
              />
            </Center>
          )}
          {(state === 'No data' || noResults) && (
            <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>
              <EmptyState
                icon={<Icon icon={Inbox} size="lg" />}
                title={noResults ? 'No matching orders' : 'No orders to show'}
                description={
                  noResults
                    ? 'No orders match the West region filter.'
                    : 'No orders were recorded during this period.'
                }
                isCompact
                actions={
                  noResults ? (
                    <Button
                      label="Clear filters"
                      onClick={() => setFiltered(false)}
                    />
                  ) : undefined
                }
              />
            </Center>
          )}
          {state === 'Error' && (
            <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>
              <EmptyState
                icon={<Icon icon={CircleX} size="lg" color="error" />}
                title="Couldn’t load weekly orders"
                description="Try loading the chart again."
                isCompact
                actions={
                  <Button
                    label="Retry"
                    onClick={() => {
                      setState('Initial loading');
                      setRetrying(true);
                      onRetry?.();
                    }}
                  />
                }
              />
            </Center>
          )}
          {state === 'Refreshing' && (
            <Banner status="info" title="Updating · last updated 3:42 PM UTC" />
          )}
          {partial && (
            <Banner
              status="warning"
              title="Wednesday’s order data is unavailable."
            />
          )}
          <Text as="div" role="status" type="supporting" xstyle={styles.status}>
            {state === 'No matching results' && !filtered ? (
              'Showing all regions.'
            ) : retrying ? (
              <VisuallyHidden>Loading weekly orders…</VisuallyHidden>
            ) : (
              ''
            )}
          </Text>
        </VStack>
      </Card>
    </VStack>
  );
}
