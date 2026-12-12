// Copyright (c) Meta Platforms, Inc. and affiliates.
import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {Button, Table, VStack, useTableLoadingState} from '@astryxdesign/core';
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
