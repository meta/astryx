// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Four orders, a small promise cache and a simulated order request
 * @output A Table that warms each order when a person shows intent to open
 *   it, and a detail line that reads the warmed order
 * @position Lab useTablePrefetch's docsite example and copyable CLI block
 */

import {useMemo, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {VStack} from '@astryxdesign/core/Layout';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {useTablePrefetch, type TablePrefetchTrigger} from '@astryxdesign/lab';

interface Order extends Record<string, unknown> {
  id: string;
  customer: string;
  total: string;
}

interface OrderDetail {
  id: string;
  items: number;
}

const orders: Order[] = [
  {id: '1042', customer: 'Ana Costa', total: '£120.00'},
  {id: '1043', customer: 'Bruno Silva', total: '£64.50'},
  {id: '1044', customer: 'Chen Wei', total: '£310.25'},
  {id: '1045', customer: 'Dana Levi', total: '£42.00'},
];

// Stands in for a network request.
function fetchOrder(id: string): Promise<OrderDetail> {
  return new Promise(resolve => {
    setTimeout(() => resolve({id, items: (Number(id) % 4) + 1}), 400);
  });
}

// A minimal promise cache. A failed load leaves the cache, so the next intent
// loads again.
const cache = new Map<string, Promise<OrderDetail>>();
function warm(id: string): Promise<OrderDetail> {
  let detail = cache.get(id);
  if (detail == null) {
    detail = fetchOrder(id).catch(error => {
      cache.delete(id);
      throw error;
    });
    cache.set(id, detail);
  }
  return detail;
}

export default function TablePrefetchShowcase() {
  const [warmed, setWarmed] = useState<string[]>([]);
  const [opened, setOpened] = useState<string | null>(null);

  const prefetch = useTablePrefetch<Order>({
    onPrefetch: ({item, trigger}) => {
      setWarmed(current => [...current, describe(item.id, trigger)]);
      return warm(item.id);
    },
  });

  const columns = useMemo((): TableColumn<Order>[] => {
    const open = (id: string) => {
      setOpened(`Order #${id}: loading…`);
      void warm(id).then(detail =>
        setOpened(`Order #${detail.id}: ${detail.items} items`),
      );
    };
    return [
      {
        key: 'id',
        header: 'Order',
        renderCell: order => (
          <Button
            label={`Open order #${order.id}`}
            variant="ghost"
            size="sm"
            onClick={() => open(order.id)}>
            #{order.id}
          </Button>
        ),
      },
      {key: 'customer', header: 'Customer'},
      {key: 'total', header: 'Total', align: 'end'},
    ];
  }, []);

  return (
    <VStack gap={3} width="100%">
      <Table data={orders} columns={columns} idKey="id" plugins={{prefetch}} />
      <Text type="supporting" color="secondary">
        {opened ?? 'Point at, focus or press an order to warm it.'}
      </Text>
      <Text type="supporting" color="secondary">
        Warmed: {warmed.length === 0 ? 'none yet' : warmed.join(', ')}
      </Text>
    </VStack>
  );
}

function describe(id: string, trigger: TablePrefetchTrigger): string {
  return `#${id} (${trigger})`;
}
