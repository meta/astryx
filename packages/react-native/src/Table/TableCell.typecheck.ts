// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TableCell (rn-library.md section 4). No runtime.
import type {TableCellProps} from './TableCell';

export const accepted: TableCellProps[] = [
  {},
  {children: 'Words', id: 'c', isHidden: false},
];

export const rejected: TableCellProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, onPress: () => undefined},
];
