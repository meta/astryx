// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DropdownMenuDivider (rn-library.md section 4). No runtime.

import type {DropdownMenuDividerProps} from './DropdownMenuDivider';

export const accepted: DropdownMenuDividerProps[] = [
  {},
  {id: 'd', isHidden: true},
];

export const rejected: DropdownMenuDividerProps[] = [
  // prettier-ignore
  // @ts-expect-error a divider takes no children
  {children: null},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
