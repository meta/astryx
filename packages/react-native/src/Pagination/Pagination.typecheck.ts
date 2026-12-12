// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Pagination (rn-library.md section 4). No runtime.
import type {PaginationProps} from './Pagination';

const onChange = (page: number): number => page;

export const accepted: PaginationProps[] = [
  {page: 1, onChange},
  {
    page: 2,
    onChange,
    totalItems: 100,
    totalPages: 10,
    hasMore: true,
    pageSize: 20,
    pageSizeOptions: [10, 20],
    onPageSizeChange: onChange,
    variant: 'input',
    pageLabel: 'Row',
    hasFirstLast: false,
    step: 2,
    siblingCount: 2,
    size: 'sm',
    isDisabled: true,
    label: 'Results pages',
    id: 'p',
    isHidden: false,
  },
];

export const rejected: PaginationProps[] = [
  // prettier-ignore
  // @ts-expect-error page and onChange are required (controlled only)
  {},
  // prettier-ignore
  // @ts-expect-error onChange is required
  {page: 1},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {page: 1, onChange, changeAction: async () => undefined},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {page: 1, onChange, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {page: 1, onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {page: 1, onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {page: 1, onChange, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label is)
  {page: 1, onChange, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {page: 1, onChange, variant: 'numbers'},
  // prettier-ignore
  // @ts-expect-error size is sm or md
  {page: 1, onChange, size: 'lg'},
];
