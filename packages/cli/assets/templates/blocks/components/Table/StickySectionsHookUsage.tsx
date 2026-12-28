// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Table, useTableStickySections} from '@astryxdesign/core/Table';
import {Card} from '@astryxdesign/core/Card';

interface Order extends Record<string, unknown> {
  id: string;
  customer: string;
  status: string;
  total: string;
}

const statuses = ['Paid', 'Pending', 'Refunded', 'Shipped'];

const orders: Order[] = Array.from({length: 30}, (_, index) => ({
  id: String(index + 1),
  customer: `Customer ${index + 1}`,
  status: statuses[index % statuses.length],
  total: `$${(index * 37 + 120).toLocaleString('en-US')}.00`,
}));

const columns = [
  {key: 'id', header: 'Order'},
  {key: 'customer', header: 'Customer'},
  {key: 'status', header: 'Status'},
  {key: 'total', header: 'Total', align: 'end' as const},
];

export default function StickySectionsHookUsage() {
  const stickySections = useTableStickySections<Order>();

  return (
    // A Card with a set height scrolls its own content, so the header sticks
    // to the Card's top edge while the orders scroll under it.
    <Card height={320}>
      <Table
        aria-label="Orders"
        data={orders}
        columns={columns}
        idKey="id"
        plugins={{stickySections}}
      />
    </Card>
  );
}
