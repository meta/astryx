// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for MediaTheme (rn-library.md section 4). No runtime.
import type {MediaThemeProps} from './MediaTheme';

export const accepted: MediaThemeProps[] = [
  {mode: 'auto', children: null},
  {
    mode: 'auto',
    fallback: 'light',
    id: 'media',
    isHidden: false,
    children: null,
  },
];

export const rejected: MediaThemeProps[] = [
  // prettier-ignore
  // @ts-expect-error mode is required
  {children: null},
  {
    // prettier-ignore
    // @ts-expect-error mode is a closed set
    mode: 'inverted',
    children: null,
  },
  {
    mode: 'dark',
    children: null,
    // prettier-ignore
    // @ts-expect-error fallback has no auto
    fallback: 'auto',
  },
  {
    mode: 'dark',
    children: null,
    // prettier-ignore
    // @ts-expect-error style is not a prop
    style: {},
  },
  {
    mode: 'dark',
    children: null,
    // prettier-ignore
    // @ts-expect-error xstyle is web-only
    xstyle: {},
  },
  {
    mode: 'dark',
    children: null,
    // prettier-ignore
    // @ts-expect-error className is web-only
    className: 'x',
  },
  {
    mode: 'dark',
    children: null,
    // prettier-ignore
    // @ts-expect-error onPress is not a core event name
    onPress: () => undefined,
  },
  {
    mode: 'dark',
    children: null,
    // prettier-ignore
    // @ts-expect-error testID comes from id
    testID: 'x',
  },
  {
    mode: 'dark',
    children: null,
    // prettier-ignore
    // @ts-expect-error accessibilityLabel is not a platform override
    accessibilityLabel: 'x',
  },
];
