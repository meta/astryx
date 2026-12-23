// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for OverflowList (rn-library.md section 4). No runtime.

import type {OverflowListProps} from './OverflowList';

export const accepted: OverflowListProps[] = [
  {children: null},
  {
    children: null,
    onOverflowChange: items => items.map(item => item.index),
    gap: 1,
    minVisibleItems: 1,
    maxVisibleItems: 3,
    maxRows: 2,
    collapseFrom: 'start',
    behavior: 'observeParent',
    id: 'o',
    isHidden: false,
  },
];

export const rejected: OverflowListProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {gap: 1},
  // prettier-ignore
  // @ts-expect-error overflowRenderer receives the collapsed items (an array), not a count
  {children: null, overflowRenderer: (count: number) => count},
  // prettier-ignore
  // @ts-expect-error behavior is a closed set
  {children: null, behavior: 'observeWindow'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, accessibilityLabel: 'x'},
];
