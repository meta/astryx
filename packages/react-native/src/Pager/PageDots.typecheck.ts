// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for PageDots (rn-library.md section 4). No runtime.
import type {PageDotsProps} from './PageDots';

export const accepted: PageDotsProps[] = [
  {page: 1, totalPages: 4},
  {
    page: 2,
    totalPages: 4,
    onChange: (_page: number) => undefined,
    size: 'sm',
    isDisabled: true,
    label: 'Photos',
    variant: 'numeric',
    id: 'd',
    isHidden: false,
  },
];

export const rejected: PageDotsProps[] = [
  // prettier-ignore
  // @ts-expect-error totalPages is required (core Pagination)
  {page: 1},
  // prettier-ignore
  // @ts-expect-error size is a closed set (core Pagination: sm | md)
  {page: 1, totalPages: 2, size: 'lg'},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {page: 1, totalPages: 2, variant: 'progress'},
  // prettier-ignore
  // @ts-expect-error count is not the contract's name (totalPages)
  {page: 1, totalPages: 2, count: 2},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {page: 1, totalPages: 2, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {page: 1, totalPages: 2, onPress: () => undefined},
];
