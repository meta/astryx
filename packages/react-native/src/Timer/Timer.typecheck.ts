// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Timer (rn-library.md section 4). No runtime.
import type {TimerProps} from './Timer';

export const accepted: TimerProps[] = [
  {},
  {
    startTime: 1742593867000,
    format: 'clock',
    type: 'body',
    size: 'lg',
    color: 'primary',
    weight: 'semibold',
    id: 't',
    isHidden: false,
  },
];

export const rejected: TimerProps[] = [
  // prettier-ignore
  // @ts-expect-error startTime is a number of milliseconds
  {startTime: '2025-01-01'},
  // prettier-ignore
  // @ts-expect-error format is a closed set
  {format: 'countdown'},
  // prettier-ignore
  // @ts-expect-error type is a closed set
  {type: 'title'},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
];
