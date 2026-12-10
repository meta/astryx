// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Pager (rn-library.md section 4). No runtime.
import type {PagerProps} from './Pager';

export const accepted: PagerProps[] = [
  {children: null},
  {
    children: null,
    page: 2,
    onPageChange: (_page: number) => undefined,
    label: 'Photos',
    id: 'p',
    isHidden: false,
  },
  {children: null, defaultPage: 3},
];

export const rejected: PagerProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {page: 1},
  // prettier-ignore
  // @ts-expect-error page is a number from 1
  {children: null, page: '2'},
  // prettier-ignore
  // @ts-expect-error onPageChange receives the page number, not an event
  {children: null, onPageChange: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error index is not the contract's name (page, from 1)
  {children: null, index: 0},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
];
