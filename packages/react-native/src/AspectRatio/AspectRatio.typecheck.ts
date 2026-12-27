// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for AspectRatio (rn-library.md section 4). No runtime.
import type {AspectRatioProps} from './AspectRatio';

export const accepted: AspectRatioProps[] = [
  {ratio: 1, children: null},
  {
    ratio: 16 / 9,
    shape: 'ellipse',
    fit: 'contain',
    children: null,
    id: 'a',
    isHidden: true,
  },
];

export const rejected: AspectRatioProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop (web styling input)
  {ratio: 1, children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {ratio: 1, children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {ratio: 1, children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {ratio: 1, children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {ratio: 1, children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {ratio: 1, children: null, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error ratio is a number, not a string
  {ratio: '16/9', children: null},
  // prettier-ignore
  // @ts-expect-error ratio is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error fit is a closed set
  {ratio: 1, children: null, fit: 'fill'},
  // prettier-ignore
  // @ts-expect-error shape is a closed set
  {ratio: 1, children: null, shape: 'circle'},
];
