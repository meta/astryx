// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for LayoutHeader (rn-library.md section 4). No runtime.
import type {LayoutHeaderProps} from './LayoutHeader';

export const accepted: LayoutHeaderProps[] = [
  {},
  {
    children: null,
    hasDivider: true,
    label: 'Header',
    paddingBlockEnd: 0,
    id: 'h',
    isHidden: false,
  },
];

export const rejected: LayoutHeaderProps[] = [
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
  {role: 'banner'},
  // prettier-ignore
  // @ts-expect-error height is web-only
  {height: 56},
  // prettier-ignore
  // @ts-expect-error padding comes from the Layout
  {padding: 2},
];
