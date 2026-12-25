// Copyright (c) Meta Platforms, Inc. and affiliates.
import {useEffect, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {
  Button,
  Table,
  VStack,
  tableAccessibilityGrid,
  useTableCellPlaceholder,
  useTableErrorBoundary,
  useTableLoadingState,
} from '@astryxdesign/core';
const rows = Array.from({length: 4}, (_, index) => ({
  id: String(index),
  name: `Product ${index + 1}`,
  status: 'Available',
}));
const columns = [
  {key: 'name', header: 'Product'},
  {key: 'status', header: 'Status'},
];
const meta: Meta = {
  title: 'Core/Table loading state',
  component: Table,
};
export default meta;
function FirstLoad() {
  const loading = useTableLoadingState({isLoading: true});
  return (
    <Table
      data={[]}
      columns={[...columns, {key: 'price', header: 'Price', align: 'end'}]}
      idKey="id"
      plugins={{loading}}
    />
  );
}
export const LoadingWithNoRows: StoryObj = {
  render: () => <FirstLoad />,
};
function Reload() {
  const [isLoading, setIsLoading] = useState(false);
  const loading = useTableLoadingState({isLoading});
  return (
    <VStack gap={2}>
      <Button
        label="Reload"
        onClick={() => {
          setIsLoading(true);
          setTimeout(() => setIsLoading(false), 1500);
        }}
      />
      <Table data={rows} columns={columns} idKey="id" plugins={{loading}} />
    </VStack>
  );
}
export const ReloadKeepsRows: StoryObj = {
  render: () => <Reload />,
};
type PricedRow = {id: string; name: string; status: string; price?: string};
// At module scope, so the plugin stays the same across renders.
const isPricePending = (row: PricedRow, key: string) =>
  key === 'price' && row.price == null;
function PendingPrices() {
  const [data, setData] = useState<PricedRow[]>(rows);
  const placeholder = useTableCellPlaceholder<PricedRow>({
    isPending: isPricePending,
  });
  useEffect(() => {
    const timer = setTimeout(
      () =>
        setData(previous => previous.map(row => ({...row, price: '$10.00'}))),
      1500,
    );
    return () => clearTimeout(timer);
  }, []);
  return (
    <Table<PricedRow>
      data={data}
      columns={[...columns, {key: 'price', header: 'Price', align: 'end'}]}
      idKey="id"
      plugins={{placeholder}}
    />
  );
}
export const PendingCells: StoryObj = {
  render: () => <PendingPrices />,
};
function BadRow({isGrid = false}: {isGrid?: boolean}) {
  const errors = useTableErrorBoundary();
  return (
    <Table
      data={rows}
      columns={[
        {
          key: 'name',
          header: 'Product',
          renderCell: row => {
            if (row.id === '1') {
              throw new Error('This product cannot be shown');
            }
            return String(row.name);
          },
        },
        {key: 'status', header: 'Status'},
      ]}
      idKey="id"
      accessibility={isGrid ? tableAccessibilityGrid : undefined}
      aria-label={isGrid ? 'Products' : undefined}
      plugins={{errors}}
    />
  );
}
export const FailedGridRow: StoryObj = {
  render: () => <BadRow isGrid />,
};
export const FailedRow: StoryObj = {
  render: () => <BadRow />,
};
