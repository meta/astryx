// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ButtonGroup (rn-library.md section 4). No runtime.
import type {ButtonGroupProps} from './ButtonGroup';

export const accepted: ButtonGroupProps[] = [
  {label: 'Actions', children: null},
  {
    label: 'Actions',
    children: null,
    orientation: 'vertical',
    size: 'lg',
    isDisabled: true,
    elevation: 'high',
    id: 'g',
    isHidden: false,
  },
];

export const rejected: ButtonGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error children are required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error orientation is a closed set
  {label: 'x', children: null, orientation: 'row'},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only
  {label: 'x', children: null, 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop: label names the group
  {label: 'x', children: null, accessibilityLabel: 'x'},
];
