// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useCallback, useRef, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {
  useTableServerPagination,
  type TableServerPageRequest,
} from '@astryxdesign/lab';

const meta: Meta = {
  title: 'Lab/Hooks/useTableServerPagination',
};

export default meta;

interface Order extends Record<string, unknown> {
  id: string;
  customer: string;
  total: string;
}

const orders: Order[] = Array.from({length: 95}, (_, index) => ({
  id: `order-${1001 + index}`,
  customer: `Customer ${String(index + 1).padStart(2, '0')}`,
  total: `$${((index * 37) % 500) + 20}.00`,
}));

const columns: TableColumn<Order>[] = [
  {key: 'id', header: 'Order'},
  {key: 'customer', header: 'Customer'},
  {key: 'total', header: 'Total'},
];

const PAGE_SIZE_OPTIONS = [
  {value: '10', label: '10 rows'},
  {value: '20', label: '20 rows'},
  {value: '50', label: '50 rows'},
];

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
 * A mock server that answers each page after 600 ms and reports the total
 * number of rows, so the controls show page numbers. While a page loads, the
 * rows dim and the controls show a spinner; the first load shows placeholder
 * rows. Change the page size to start again from page 1, and turn on "Fail
 * the next request" to see the error and Try again.
 */
export const Default: StoryObj = {
  render: function ServerPaginationStory() {
    const [pageSize, setPageSize] = useState(10);
    const [failNext, setFailNext] = useState(false);
    const failNextRef = useRef(false);
    const changeFailNext = (value: boolean) => {
      failNextRef.current = value;
      setFailNext(value);
    };

    const loadPage = useCallback(
      async ({page, pageSize: size, signal}: TableServerPageRequest) => {
        await wait(600, signal);
        if (failNextRef.current) {
          changeFailNext(false);
          throw new Error('The request failed');
        }
        const start = (page - 1) * size;
        return {
          rows: orders.slice(start, start + size),
          totalItems: orders.length,
        };
      },
      [],
    );

    const result = useTableServerPagination<Order>({
      loadPage,
      pageSize,
      formatLoadingLabel: page => `Loading page ${page}`,
    });

    return (
      <VStack gap={3} width={560}>
        <HStack gap={4} vAlign="end">
          <Selector
            label="Page size"
            options={PAGE_SIZE_OPTIONS}
            value={String(pageSize)}
            onChange={value => value != null && setPageSize(Number(value))}
          />
          <Switch
            label="Fail the next request"
            value={failNext}
            onChange={changeFailNext}
          />
        </HStack>
        {result.error != null && (
          <Banner
            role="alert"
            status="error"
            title="The page did not load"
            endContent={
              <Button label="Try again" size="sm" onClick={result.retry} />
            }
          />
        )}
        <Table
          data={result.data}
          columns={columns}
          idKey="id"
          plugins={{pagination: result.plugin}}
        />
        <Text type="supporting">
          {`Page ${result.page}, ${result.totalItems} orders in all${result.isLoading ? ', loading' : ''}`}
        </Text>
      </VStack>
    );
  },
};
