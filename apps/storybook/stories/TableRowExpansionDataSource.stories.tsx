// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useCallback, useRef, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {VStack} from '@astryxdesign/core/Stack';
import {
  Table,
  useTableRowExpansion,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {useTableRowExpansionDataSource} from '@astryxdesign/lab';

const meta: Meta = {
  title: 'Lab/Hooks/useTableRowExpansionDataSource',
};

export default meta;

interface Order extends Record<string, unknown> {
  id: string;
  customer: string;
  status: string;
}

interface OrderDetail {
  items: string[];
  address: string;
}

const orders: Order[] = [
  {id: 'ord-1001', customer: 'Ada Park', status: 'Shipped'},
  {id: 'ord-1002', customer: 'Ben Ortiz', status: 'Processing'},
  {id: 'ord-1003', customer: 'Chloe Wu', status: 'Delivered'},
  {id: 'ord-1004', customer: 'Dev Rao', status: 'Shipped'},
  {id: 'ord-1005', customer: 'Ella Novak', status: 'Processing'},
];

// This order fails on its first load, so Try again has something to fix.
const FAILING_ORDER = 'ord-1004';

const columns: TableColumn<Order>[] = [
  {key: 'id', header: 'Order'},
  {key: 'customer', header: 'Customer'},
  {key: 'status', header: 'Status'},
];

// Outside the component, so renderExpanded keeps its identity.
const getOrderKey = (order: Order) => order.id;
const getOrderLabel = (order: Order) => order.customer;
const renderDetail = (detail: OrderDetail) => (
  <VStack gap={1} padding={3}>
    <Text>{detail.items.join(', ')}</Text>
    <Text type="supporting">{`Ship to ${detail.address}`}</Text>
  </VStack>
);

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      {once: true},
    );
  });
}

/**
 * Open a row to load its detail after 700 ms; the panel shows a loading
 * message meanwhile. Order ord-1004 fails on its first load: Try again loads
 * it. Close and open a row again to see loaded content without a new request.
 */
export const Default: StoryObj = {
  render: function RowExpansionDataStory() {
    const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
    const [requests, setRequests] = useState(0);
    const failedRef = useRef(new Set<string>());

    const loadContent = useCallback(
      async (order: Order, {signal}: {signal: AbortSignal}) => {
        setRequests(count => count + 1);
        await wait(700, signal);
        if (order.id === FAILING_ORDER && !failedRef.current.has(order.id)) {
          failedRef.current.add(order.id);
          throw new Error('The request failed');
        }
        return {
          items: [`${order.customer}'s first item`, 'Gift wrap'],
          address: `${order.id.slice(4)} Market Street`,
        };
      },
      [],
    );

    const details = useTableRowExpansionDataSource<Order, OrderDetail>({
      getRowKey: getOrderKey,
      loadContent,
      renderContent: renderDetail,
      loadingLabel: 'Loading order details',
      errorLabel: 'Order details did not load',
      retryLabel: 'Try again',
    });
    const expansion = useTableRowExpansion<Order>({
      expandedKeys,
      onToggle: key =>
        setExpandedKeys(previous => {
          const next = new Set(previous);
          if (next.has(key)) {
            next.delete(key);
          } else {
            next.add(key);
          }
          return next;
        }),
      getRowKey: getOrderKey,
      getRowLabel: getOrderLabel,
      renderExpanded: details.renderExpanded,
    });

    return (
      <VStack gap={3} width={560}>
        <Table
          data={orders}
          columns={columns}
          idKey="id"
          plugins={{expansion}}
        />
        <Text type="supporting">{`Requests so far: ${requests}`}</Text>
      </VStack>
    );
  },
};
