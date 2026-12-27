// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TopNav (rn-library.md section 4). No runtime.
import type {TopNavProps} from './TopNav';

export const accepted: TopNavProps[] = [
  {},
  {
    heading: null,
    startContent: null,
    children: null,
    centerContent: null,
    endContent: null,
    label: 'Main',
    id: 'nav',
    isHidden: false,
  },
];

export const rejected: TopNavProps[] = [
  // prettier-ignore
  // @ts-expect-error label is words
  {label: 3},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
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
  // @ts-expect-error accessibilityLabel is not a prop: label names the bar
  {accessibilityLabel: 'x'},
];
