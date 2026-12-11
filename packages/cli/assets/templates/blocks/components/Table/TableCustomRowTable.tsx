// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useMemo} from 'react';
import {
  Table,
  TableCell,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';

interface Order extends Record<string, unknown> {
  id: string;
  customer: string;
  status: 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  total: number;
  cancelledOn?: string;
}

const orders: Order[] = [
  {id: '1042', customer: 'Ana Costa', status: 'Shipped', total: 120},
  {
    id: '1043',
    customer: 'Bruno Silva',
    status: 'Cancelled',
    total: 64.5,
    cancelledOn: '12 March',
  },
  {id: '1044', customer: 'Chen Wei', status: 'Processing', total: 310.25},
  {id: '1045', customer: 'Dana Levi', status: 'Delivered', total: 42},
  {id: '1046', customer: 'Emeka Obi', status: 'Shipped', total: 89.99},
];

const price = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
});

const columns: TableColumn<Order>[] = [
  {key: 'id', header: 'Order', renderCell: order => `#${order.id}`},
  {key: 'customer', header: 'Customer'},
  {key: 'status', header: 'Status'},
  {
    key: 'total',
    header: 'Total',
    align: 'end',
    renderCell: order => price.format(order.total),
  },
];

/**
 * Renders a cancelled order as one full-width row. The row transform replaces
 * the row's cells before they mount, so the column renderers do not run for
 * that row. Every other row passes through unchanged. `columnCount` is the
 * number of columns the table renders: count the columns other plugins add,
 * such as a selection or row index column.
 */
function useCancelledOrderRows(columnCount: number): TablePlugin<Order> {
  return useMemo(
    (): TablePlugin<Order> => ({
      rowModel: 'flat',
      transformBodyRow: (props, order) => {
        if (order.status !== 'Cancelled') {
          return props;
        }
        return {
          ...props,
          children: (
            <TableCell colSpan={columnCount}>
              <Text type="supporting" color="secondary">
                Order #{order.id} was cancelled on {order.cancelledOn}. Refund
                sent to {order.customer}.
              </Text>
            </TableCell>
          ),
        };
      },
    }),
    [columnCount],
  );
}

export default function TableCustomRowTable() {
  const cancelledOrderRows = useCancelledOrderRows(columns.length);

  return (
    <Table
      data={orders}
      columns={columns}
      idKey="id"
      plugins={{cancelledOrderRows}}
    />
  );
}
