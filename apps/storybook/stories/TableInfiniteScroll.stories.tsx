// Copyright (c) Meta Platforms, Inc. and affiliates.
import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, waitFor} from 'storybook/test';
import {Table, useTableInfiniteScroll} from '@astryxdesign/core';
const LOAD_DELAY_MS = 400;
const rows = Array.from({length: 20}, (_, index) => ({
  id: String(index),
  name: `Product ${index + 1}`,
}));
const meta: Meta = {
  title: 'Core/Table infinite loading',
  component: Table,
};
export default meta;
function Example() {
  const [data, setData] = useState(rows.slice(0, 4));
  const [isLoading, setIsLoading] = useState(false);
  const loading = useTableInfiniteScroll({
    hasMore: data.length < 20,
    isLoading,
    onLoadMore: async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, LOAD_DELAY_MS));
      setData(previous => rows.slice(0, previous.length + 4));
      setIsLoading(false);
    },
  });
  return (
    <Table
      data={data}
      columns={[{key: 'name', header: 'Product'}]}
      idKey="id"
      plugins={{loading}}
    />
  );
}
export const ManualAndAutomaticLoading: StoryObj = {
  render: () => <Example />,
  // Loads chain while the end of the table is in view. The story is done when
  // the row count holds for longer than one load takes, so a picture taken
  // then shows the same rows on a fast or a slow machine.
  play: async ({canvasElement}) => {
    let count = -1;
    let since = Date.now();
    await waitFor(
      () => {
        const now = canvasElement.querySelectorAll('tbody tr').length;
        if (now !== count) {
          count = now;
          since = Date.now();
        }
        expect(Date.now() - since).toBeGreaterThan(LOAD_DELAY_MS * 2.5);
      },
      {timeout: 15000, interval: 100},
    );
  },
};
