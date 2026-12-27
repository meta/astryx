// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for NavIcon (rn-library.md section 4). No runtime.
import type {NavIconProps} from './NavIcon';

export const accepted: NavIconProps[] = [
  {icon: null},
  {icon: 'x', id: 'n', isHidden: true},
];

export const rejected: NavIconProps[] = [
  // prettier-ignore
  // @ts-expect-error icon is required
  {},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {icon: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {icon: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {icon: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop (display only)
  {icon: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {icon: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {icon: null, accessibilityLabel: 'x'},
];
