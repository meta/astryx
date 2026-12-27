// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TreeList (rn-library.md section 4). No runtime.
import type {TreeListProps} from './TreeList';

export const accepted: TreeListProps[] = [
  {items: []},
  {
    items: [
      {
        id: '1',
        label: 'A',
        description: 'd',
        startContent: null,
        endContent: null,
        isExpanded: true,
        isSelected: false,
        isDisabled: false,
        children: [{id: '1a', label: 'B'}],
      },
    ],
    density: 'compact',
    variant: 'noGuides',
    header: 'Files',
    id: 't',
    isHidden: false,
  },
];

export const rejected: TreeListProps[] = [
  // prettier-ignore
  // @ts-expect-error items is required
  {density: 'compact'},
  // prettier-ignore
  // @ts-expect-error an item needs an id
  {items: [{label: 'A'}]},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {items: [], variant: 'dotted'},
  // prettier-ignore
  // @ts-expect-error animatedLayout is web-only
  {items: [], animatedLayout: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {items: [], xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {items: [], style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {items: [], testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {items: [], accessibilityLabel: 'x'},
];
