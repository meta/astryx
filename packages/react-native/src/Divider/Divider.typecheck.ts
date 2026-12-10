// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Divider (rn-library.md section 4). No runtime.
import type {DividerProps} from './Divider';

export const accepted: DividerProps[] = [
  {},
  {
    orientation: 'vertical',
    label: 'or',
    variant: 'strong',
    isFullBleed: true,
    id: 'd',
    isHidden: false,
  },
];

export const rejected: DividerProps[] = [
  // prettier-ignore
  // @ts-expect-error orientation is a closed set
  {orientation: 'diagonal'},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {variant: 'bold'},
  // prettier-ignore
  // @ts-expect-error the label is words (a text slot), not an element
  {label: {}},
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
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
