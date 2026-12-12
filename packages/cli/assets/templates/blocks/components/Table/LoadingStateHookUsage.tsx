// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useEffect, useRef, useState} from 'react';
import {Button, VStack} from '@astryxdesign/core';
import {Table, useTableLoadingState} from '@astryxdesign/core/Table';

interface Order extends Record<string, unknown> {
  id: string;
  customer: string;
  total: string;
}

const orders: Order[] = [
  {id: '1001', customer: 'Avery Chen', total: '$120.00'},
  {id: '1002', customer: 'Jordan Patel', total: '$84.50'},
  {id: '1003', customer: 'Sam Rivera', total: '$42.25'},
];
const columns = [
  {key: 'id', header: 'Order'},
  {key: 'customer', header: 'Customer'},
  {key: 'total', header: 'Total', align: 'end' as const},
];

function fetchOrders(): Promise<Order[]> {
  return new Promise(resolve => setTimeout(() => resolve(orders), 1500));
}

export default function LoadingStateHookUsage() {
  const [data, setData] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const loading = useTableLoadingState<Order>({
    isLoading,
    placeholderRowCount: 3,
  });

  const latestRequest = useRef(0);

  // The first load starts when the example mounts.
  useEffect(() => {
    let isCurrent = true;
    fetchOrders().then(rows => {
      if (isCurrent && latestRequest.current === 0) {
        setData(rows);
        setIsLoading(false);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  // A reload starts from the click itself; only the latest request applies.
  const reload = () => {
    const request = ++latestRequest.current;
    setIsLoading(true);
    fetchOrders().then(rows => {
      if (request === latestRequest.current) {
        setData(rows);
        setIsLoading(false);
      }
    });
  };

  return (
    <VStack gap={2}>
      <Button label="Reload" onClick={reload} />
      <Table<Order>
        aria-label="Orders"
        data={data}
        columns={columns}
        idKey="id"
        plugins={{loading}}
      />
    </VStack>
  );
}
