// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for FormLayout (rn-library.md section 4). No runtime.
import type {FormLayoutProps} from './FormLayout';

export const accepted: FormLayoutProps[] = [
  {},
  {
    direction: 'horizontal-labels',
    defaultOptionality: 'required',
    children: null,
    id: 'f',
    isHidden: false,
  },
];

export const rejected: FormLayoutProps[] = [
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
  // @ts-expect-error direction is a closed set
  {direction: 'row'},
  // prettier-ignore
  // @ts-expect-error defaultOptionality is a closed set
  {defaultOptionality: 'none'},
];
