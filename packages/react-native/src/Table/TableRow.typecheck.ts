// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TableRow (rn-library.md section 4). No runtime.
import type {TableRowProps} from './TableRow';

export const accepted: TableRowProps[] = [
  {children: null},
  {children: null, id: 's', isHidden: false},
  // library additions: a pressable, selected row with its spoken words
  {
    children: null,
    onClick: () => undefined,
    isSelected: true,
    accessibilityLabel: 'Alice Chen',
    accessibilityValue: 'Engineer, Active',
    accessibilityHint: 'Opens the person',
  },
];

export const rejected: TableRowProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {id: 'x'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // onPress is the same press as onClick: either name type-checks
  {children: null, onPress: () => undefined},
];
