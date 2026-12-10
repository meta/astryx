// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Card (rn-library.md section 4). No runtime.
import type {CardProps} from './Card';

export const accepted: CardProps[] = [
  {},
  {
    children: null,
    padding: 0.5,
    variant: 'teal',
    elevation: 'high',
    id: 'c',
    isHidden: false,
  },
];

export const rejected: CardProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop (web styling input)
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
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
  // prettier-ignore
  // @ts-expect-error width is web-only
  {width: 100},
  // prettier-ignore
  // @ts-expect-error height is web-only
  {height: 100},
  // prettier-ignore
  // @ts-expect-error maxWidth is web-only
  {maxWidth: 100},
  // prettier-ignore
  // @ts-expect-error minHeight is web-only
  {minHeight: 100},
  // prettier-ignore
  // @ts-expect-error padding is a spacing step
  {padding: 7},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {variant: 'success'},
  // prettier-ignore
  // @ts-expect-error elevation is a closed set
  {elevation: 'max'},
];
