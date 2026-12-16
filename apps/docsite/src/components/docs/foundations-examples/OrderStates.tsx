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

const partialOrders = orders.map(row =>
  row.day === 'Wed' ? {...row, orders: null} : row,
);

const emptyStates = {
  'No data': {
    title: 'No orders to show',
    description: 'No orders were recorded during this period.',
  },
  'No matching results': {
    title: 'No matching orders',
    description: 'No orders match the West region filter.',
  },
  Error: {
    title: 'Couldn’t load weekly orders',
    description: 'Try loading the chart again.',
  },
};

export default function OrderStates({
  initialState = 'Initial loading',
  onRetry,
}: {initialState?: OrderChartState; onRetry?: () => void} = {}) {
  const [state, setState] = useState<OrderChartState | 'Ready'>(initialState);
  const empty =
    state === 'No data' || state === 'No matching results' || state === 'Error'
      ? emptyStates[state]
      : undefined;
  const showChart = !empty && state !== 'Initial loading';
  const title = 'Weekly orders';
  const subtitle =
    state === 'No matching results'
      ? 'This view covers June 1–5 for the West region.'
      : 'This view covers June 1–5 across all regions.';

  return (
    <Card padding={4}>
      <VStack gap={4} minHeight={280}>
        {showChart ? (
          <Chart
            title={title}
            subtitle={subtitle}
            data={state === 'Partial data' ? partialOrders : orders}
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
        {!showChart && (
          <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>
            {empty ? (
              <EmptyState
                {...empty}
                icon={
                  state === 'Error' ? (
                    <Icon icon={CircleX} size="lg" color="error" />
                  ) : (
                    <Icon icon={Inbox} size="lg" />
                  )
                }
                isCompact
                actions={
                  state === 'Error' ? (
                    <Button
                      label="Retry"
                      onClick={() => {
                        setState('Initial loading');
                        onRetry?.();
                      }}
                    />
                  ) : state === 'No matching results' ? (
                    <Button
                      label="Clear filters"
                      onClick={() => setState('Ready')}
                    />
                  ) : undefined
                }
              />
            ) : (
              <Spinner label="Loading weekly orders…" />
            )}
          </Center>
        )}
        {state === 'Refreshing' && (
          <Banner status="info" title="Updating · last updated 3:42 PM UTC" />
        )}
        {state === 'Partial data' && (
          <Banner
            status="warning"
            title="Wednesday’s order data is unavailable."
          />
        )}
        <Text as="div" role="status" type="supporting" xstyle={styles.status}>
          {state === 'Ready' ? 'Showing all regions.' : ''}
        </Text>
      </VStack>
    </Card>
  );
}
