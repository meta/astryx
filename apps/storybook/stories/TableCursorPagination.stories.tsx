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
  useTableCursorPagination,
  type TableCursorPageRequest,
} from '@astryxdesign/lab';

const meta: Meta = {
  title: 'Lab/Hooks/useTableCursorPagination',
};

export default meta;

interface Person extends Record<string, unknown> {
  id: string;
  name: string;
  team: string;
}

const TEAMS = ['Design', 'Engineering', 'Research', 'Support', 'Sales'];

const people: Person[] = Array.from({length: 95}, (_, index) => ({
  id: `person-${index + 1}`,
  name: `Person ${String(index + 1).padStart(2, '0')}`,
  team: TEAMS[index % TEAMS.length],
}));

const columns: TableColumn<Person>[] = [
  {key: 'name', header: 'Name'},
  {key: 'team', header: 'Team'},
];

type Sort = 'name-asc' | 'name-desc' | 'team';

const SORT_OPTIONS = [
  {value: 'name-asc', label: 'Name, A to Z'},
  {value: 'name-desc', label: 'Name, Z to A'},
  {value: 'team', label: 'Team'},
];

function sortPeople(sort: Sort): Person[] {
  const sorted = [...people];
  if (sort === 'name-desc') {
    sorted.reverse();
  } else if (sort === 'team') {
    sorted.sort((a, b) => a.team.localeCompare(b.team));
  }
  return sorted;
}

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
 * A mock server that answers each page after 600 ms. The cursor is the index
 * of the first row of the page. While a page loads, the rows dim and the
 * controls show a spinner; the first load shows placeholder rows. Change the
 * sort to start again from page 1, and turn on "Fail the next request" to see
 * the error and Try again.
 */
export const Default: StoryObj = {
  render: function CursorPaginationStory() {
    const [sort, setSort] = useState<Sort>('name-asc');
    const [failNext, setFailNext] = useState(false);
    const failNextRef = useRef(false);
    const changeFailNext = (value: boolean) => {
      failNextRef.current = value;
      setFailNext(value);
    };

    const loadPage = useCallback(
      async ({cursor, pageSize, signal}: TableCursorPageRequest<number>) => {
        await wait(600, signal);
        if (failNextRef.current) {
          changeFailNext(false);
          throw new Error('The request failed');
        }
        const rows = sortPeople(sort);
        const start = cursor ?? 0;
        const end = start + pageSize;
        return {
          rows: rows.slice(start, end),
          nextCursor: end < rows.length ? end : null,
        };
      },
      [sort],
    );

    const result = useTableCursorPagination<Person, number>({
      loadPage,
      resetKey: sort,
      formatLoadingLabel: page => `Loading page ${page}`,
    });

    return (
      <VStack gap={3} width={560}>
        <HStack gap={4} vAlign="end">
          <Selector
            label="Sort"
            options={SORT_OPTIONS}
            value={sort}
            onChange={value => value != null && setSort(value as Sort)}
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
          {`Page ${result.page}${result.isLoading ? ', loading' : ''}`}
        </Text>
      </VStack>
    );
  },
};
