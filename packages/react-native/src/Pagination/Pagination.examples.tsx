// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ExampleState} from '../examples/types';
import {SampleFrame} from '../Layout/internal/samples';
import {HStack} from '../HStack/HStack';
import {VStack} from '../VStack/VStack';
import {PlaceholderArt} from '../internal/placeholderArt/PlaceholderArt';
import {Pagination, type PaginationProps} from './Pagination';
import {PAGINATION_CONTRACT} from './Pagination.contract';

/** Every example is controlled: the page (and the page size, where the example has one) live in the example state. */
function controlled(
  props: Partial<PaginationProps>,
  state: ExampleState<PaginationProps>,
): React.ReactElement {
  const [page = 1, setPage] = state.useValue('page', props.page ?? 1);
  const [pageSize = 10, setPageSize] = state.useValue(
    'pageSize',
    props.pageSize ?? 10,
  );
  const sized =
    props.pageSize !== undefined || props.pageSizeOptions !== undefined;
  return (
    <SampleFrame>
      <Pagination
        {...props}
        page={page}
        onChange={setPage}
        {...(sized ? {pageSize, onPageSizeChange: setPageSize} : null)}
      />
    </SampleFrame>
  );
}

const SLIDES = ['harbour', 'meadow', 'dunes', 'summit', 'lagoon'];

/** The dots under the slide they page through: the art follows the page. */
function carousel(
  props: Partial<PaginationProps>,
  state: ExampleState<PaginationProps>,
): React.ReactElement {
  const [page = 1, setPage] = state.useValue('page', props.page ?? 1);
  return (
    <SampleFrame>
      <VStack gap={2}>
        <PlaceholderArt
          seed={SLIDES[(page - 1) % SLIDES.length]!}
          ratio={16 / 9}
          radius="inner"
        />
        <HStack hAlign="center">
          <Pagination {...props} page={page} onChange={setPage} />
        </HStack>
      </VStack>
    </SampleFrame>
  );
}

export const examples = defineExamples<PaginationProps>({
  name: 'Pagination',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'changeAction is web-only (it returns a promise): no built-in pending state while an async page load runs',
    },
    {
      kind: 'platform',
      text: 'the region name is leading words, not a navigation landmark',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Numbered pages',
      props: seed<PaginationProps>('Pagination', PAGINATION_CONTRACT),
      render: controlled,
    },
    {
      id: 'count',
      title: 'Item range',
      props: {variant: 'count', totalItems: 248, pageSize: 25, page: 2},
      render: controlled,
    },
    {
      id: 'compact',
      title: 'Compact with first and last',
      props: {variant: 'compact', totalPages: 12, hasFirstLast: true, page: 3},
      source: [
        '<Pagination',
        '  variant="compact"',
        '  totalPages={12}',
        '  hasFirstLast',
        '  page={3}',
        '  onChange={setPage}',
        '/>',
      ].join('\n'),
      render: controlled,
    },
    {
      id: 'dots',
      title: 'Dots under a carousel',
      props: {variant: 'dots', totalPages: 5, page: 2, size: 'sm'},
      source: [
        '<VStack gap={2}>',
        '  <PlaceholderArt seed="meadow" ratio={16 / 9} radius="inner" />',
        '  <HStack hAlign="center">',
        '    <Pagination',
        '      variant="dots"',
        '      totalPages={5}',
        '      page={2}',
        '      size="sm"',
        '      onChange={setPage}',
        '    />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: carousel,
    },
    {
      id: 'input',
      title: 'Page box',
      props: {variant: 'input', totalPages: 40, page: 7, size: 'sm'},
      source: [
        '<Pagination',
        '  variant="input"',
        '  totalPages={40}',
        '  page={7}',
        '  size="sm"',
        '  onChange={setPage}',
        '/>',
      ].join('\n'),
      render: controlled,
    },
    {
      id: 'cursor',
      title: 'Unknown total (cursor pagination)',
      props: {variant: 'compact', hasMore: true, page: 3},
      source: [
        '<Pagination',
        '  variant="compact"',
        '  hasMore',
        '  page={3}',
        '  onChange={setPage}',
        '/>',
      ].join('\n'),
      render: controlled,
    },
  ],
  stories: [
    {id: 'middle', label: 'Middle page', props: {page: 5}},
    {id: 'last', label: 'Last page', props: {page: 10}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true, page: 3}},
    {
      id: 'input-no-first-last',
      label: 'Page box, no first and last, custom page word',
      example: 'input',
      props: {hasFirstLast: false, pageLabel: 'Row'},
    },
    {
      id: 'cursor-end',
      label: 'Unknown total, at the end',
      example: 'cursor',
      props: {hasMore: false},
    },
    {
      id: 'page-sizes',
      label: 'With page sizes',
      example: 'count',
      props: {
        totalItems: 120,
        pageSize: 10,
        pageSizeOptions: [10, 20, 50],
        page: 1,
      },
    },
    {
      id: 'stride',
      label: 'Five pages per press',
      props: {
        variant: 'pages',
        totalPages: 30,
        step: 5,
        siblingCount: 0,
        page: 15,
      },
    },
    {id: 'first', label: 'First page', props: {page: 1}},
    {
      id: 'one-page',
      label: 'One page',
      props: {variant: 'pages', totalPages: 1, page: 1},
    },
    {
      id: 'zero-pages',
      label: 'Zero pages',
      props: {variant: 'pages', totalPages: 0, page: 1},
    },
    {
      id: 'page-past-end',
      label: 'Page past the last',
      props: {variant: 'pages', totalPages: 10, page: 14},
    },
    {
      id: 'ten-thousand-pages',
      label: '10,000 pages, middle',
      props: {variant: 'pages', totalPages: 10_000, page: 5_000},
    },
    {
      id: 'wide-siblings',
      label: 'Three pages either side',
      props: {variant: 'pages', totalPages: 40, siblingCount: 3, page: 20},
    },
    {
      id: 'small-disabled',
      label: 'Small, disabled',
      props: {size: 'sm', isDisabled: true, page: 3},
    },
    {
      id: 'count-no-items',
      label: 'Item range, no items',
      example: 'count',
      props: {totalItems: 0, page: 1},
    },
    {
      id: 'count-last-partial',
      label: 'Item range, last partial page',
      example: 'count',
      props: {page: 10},
    },
    {
      id: 'count-huge',
      label: 'Item range, over a million items',
      example: 'count',
      props: {totalItems: 1_234_567, pageSize: 50, page: 12_345},
    },
    {
      id: 'compact-first',
      label: 'Compact, first page',
      example: 'compact',
      props: {page: 1},
    },
    {
      id: 'compact-last',
      label: 'Compact, last page',
      example: 'compact',
      props: {page: 12},
    },
    {
      id: 'dots-thirty',
      label: 'Dots, 30 pages',
      example: 'dots',
      props: {totalPages: 30, page: 15},
    },
    {
      id: 'dots-medium',
      label: 'Dots, medium size',
      example: 'dots',
      props: {size: 'md'},
    },
    {
      id: 'input-huge',
      label: 'Page box, 99,999 pages',
      example: 'input',
      props: {totalPages: 99_999, page: 12_345},
    },
    {
      id: 'input-disabled',
      label: 'Page box, disabled',
      example: 'input',
      props: {isDisabled: true},
    },
    {
      id: 'long-page-word',
      label: 'Long page word',
      example: 'input',
      props: {pageLabel: 'Chapter section'},
    },
    {
      id: 'chinese-page-word',
      label: 'Chinese page word',
      example: 'input',
      props: {pageLabel: '頁'},
    },
    {
      id: 'long-label',
      label: 'Long region name',
      props: {label: 'Pages of search results for regional planning documents'},
    },
    {
      id: 'cursor-first',
      label: 'Unknown total, first page',
      example: 'cursor',
      props: {page: 1},
    },
  ],
});
