// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DropdownMenuGroup (rn-library.md section 4). No runtime.

import type {DropdownMenuGroupProps} from './DropdownMenuGroup';

export const accepted: DropdownMenuGroupProps[] = [
  {},
  {title: 'History', children: null, id: 'g', isHidden: false},
  // Library addition (gap wave 4): a row of icon-only items.
  {layout: 'row'},
  {layout: 'list'},
];

export const rejected: DropdownMenuGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error title is words
  {title: 3},
  // prettier-ignore
  // @ts-expect-error layout is list or row (no grid)
  {layout: 'grid'},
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
