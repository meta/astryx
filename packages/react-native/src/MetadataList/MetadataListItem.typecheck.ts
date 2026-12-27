// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for MetadataListItem (rn-library.md section 4). No runtime.
import type {MetadataListItemProps} from './MetadataListItem';

export const accepted: MetadataListItemProps[] = [
  {label: 'Status', children: 'Active'},
  {label: 'Status', children: null, icon: null, id: 'i', isHidden: false},
];

export const rejected: MetadataListItemProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {children: 'x'},
  // prettier-ignore
  // @ts-expect-error children (the value) is required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error label is words
  {label: {}, children: 'x'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', children: 'x', accessibilityLabel: 'x'},
];
