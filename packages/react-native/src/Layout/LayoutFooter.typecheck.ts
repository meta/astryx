// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for LayoutFooter (rn-library.md section 4). No runtime.
import type {LayoutFooterProps} from './LayoutFooter';

export const accepted: LayoutFooterProps[] = [
  {},
  {children: null, hasDivider: true, label: 'Footer', id: 'f', isHidden: false},
];

export const rejected: LayoutFooterProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop (web styling input)
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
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
  // prettier-ignore
  // @ts-expect-error role is web-only
  {role: 'contentinfo'},
  // prettier-ignore
  // @ts-expect-error height is web-only
  {height: 56},
];
