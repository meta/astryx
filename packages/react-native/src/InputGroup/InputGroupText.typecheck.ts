// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for InputGroupText (rn-library.md section 4). No runtime.
import type {InputGroupTextProps} from './InputGroupText';

export const accepted: InputGroupTextProps[] = [
  {children: '$'},
  {children: 'kg', id: 't', isHidden: false},
];

export const rejected: InputGroupTextProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {children: '$', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: '$', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {children: '$', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: '$', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: '$', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: '$', accessibilityLabel: 'x'},
];
