// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for NavHeadingMenu (rn-library.md section 4). No runtime.
import type {NavHeadingMenuProps} from './NavHeadingMenu';

export const accepted: NavHeadingMenuProps[] = [
  {children: null},
  {children: null, size: 'lg', minWidth: 240, id: 'm', isHidden: false},
];

export const rejected: NavHeadingMenuProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {size: 'sm'},
  // prettier-ignore
  // @ts-expect-error size is a closed set
  {children: null, size: 'xl'},
  // prettier-ignore
  // @ts-expect-error minWidth takes dp only (the CSS-length arm is web-only)
  {children: null, minWidth: '12rem'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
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
