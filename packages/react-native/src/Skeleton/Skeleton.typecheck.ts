// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Skeleton (rn-library.md section 4). No runtime.
import type {SkeletonProps} from './Skeleton';

export const accepted: SkeletonProps[] = [
  {},
  {
    width: 320,
    height: 80,
    radius: 'rounded',
    index: 2,
    id: 's',
    isHidden: false,
  },
  {radius: '0'},
];

export const rejected: SkeletonProps[] = [
  // prettier-ignore
  // @ts-expect-error CSS length strings are web-only (width takes dp)
  {width: '50%'},
  // prettier-ignore
  // @ts-expect-error CSS length strings are web-only (height takes dp)
  {height: '2rem'},
  // prettier-ignore
  // @ts-expect-error radius steps are the projected strings
  {radius: 3},
  // prettier-ignore
  // @ts-expect-error radius is a closed set
  {radius: 'pill'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
