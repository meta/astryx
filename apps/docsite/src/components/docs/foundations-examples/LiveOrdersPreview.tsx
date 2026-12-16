// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input The step selected by the demo’s update button.
 * @output The same chart with fresh sample data and a status announcement.
 * @position Docs-only preview, outside the copyable chart example.
 */

import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import LiveOrders, {initialOrders} from './LiveOrders';

const updatedOrders = initialOrders.map(row =>
  row.time === '9:20' ? {...row, orders: 57} : row,
);
const snapshots = [
  {data: initialOrders, status: ''},
  {
    data: updatedOrders,
    status: 'The 9:20 count rose from 51 to 57 orders. 9:00 is still selected.',
  },
  {
    data: [...updatedOrders.slice(1), {time: '9:25', orders: 44}],
    status:
      'A 9:25 reading arrived. 9:00 is outside the time window, so the selection cleared.',
  },
] as const;

export type LiveOrdersStep = 0 | 1 | 2;

export default function LiveOrdersPreview({step}: {step: LiveOrdersStep}) {
  const {data, status} = snapshots[step];
  return (
    <VStack gap={status ? 3 : 0}>
      <LiveOrders data={data} />
      <Text as="div" role="status" type="supporting">
        {status}
      </Text>
    </VStack>
  );
}
