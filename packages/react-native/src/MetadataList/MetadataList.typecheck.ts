// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for MetadataList (rn-library.md section 4). No runtime.
import type {MetadataListProps} from './MetadataList';

export const accepted: MetadataListProps[] = [
  {children: null},
  {
    children: 'x',
    columns: 'multi',
    label: {position: 'top', width: 120},
    maxNumOfItems: 3,
    orientation: 'horizontal',
    title: 'Details',
    id: 'm',
    isHidden: false,
  },
];

export const rejected: MetadataListProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {title: 'x'},
  // prettier-ignore
  // @ts-expect-error a numeric column count is not offered (DECISIONS I2)
  {children: null, columns: 3},
  // prettier-ignore
  // @ts-expect-error label.width is dp, not a CSS length
  {children: null, label: {width: '30%'}},
  // prettier-ignore
  // @ts-expect-error orientation is a closed set
  {children: null, orientation: 'diagonal'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, accessibilityLabel: 'x'},
];
