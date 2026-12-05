// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useEffect, useState} from 'react';
import {Table, useTableCellPlaceholder} from '@astryxdesign/core/Table';

interface Product extends Record<string, unknown> {
  id: string;
  name: string;
  price?: string;
}

const products: Product[] = [
  {id: '1', name: 'Desk lamp'},
  {id: '2', name: 'Notebook'},
  {id: '3', name: 'Water bottle'},
];
const prices: Record<string, string> = {
  '1': '$34.00',
  '2': '$6.50',
  '3': '$18.00',
};
const columns = [
  {key: 'name', header: 'Product'},
  {key: 'price', header: 'Price', align: 'end' as const},
];

function isPending(product: Product, columnKey: string): boolean {
  return columnKey === 'price' && product.price == null;
}

export default function CellPlaceholderHookUsage() {
  const [data, setData] = useState(products);
  const placeholder = useTableCellPlaceholder<Product>({isPending});

  // Prices arrive one at a time, after the rows.
  useEffect(() => {
    const timers = products.map((product, index) =>
      setTimeout(
        () =>
          setData(previous =>
            previous.map(row =>
              row.id === product.id ? {...row, price: prices[row.id]} : row,
            ),
          ),
        800 * (index + 1),
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <Table<Product>
      aria-label="Products"
      data={data}
      columns={columns}
      idKey="id"
      plugins={{placeholder}}
    />
  );
}
