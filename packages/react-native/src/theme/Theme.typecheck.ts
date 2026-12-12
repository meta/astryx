// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Theme (rn-library.md section 4). No runtime.
import {neutralTheme} from './generated/neutralTheme';
import type {ThemeProps} from './Theme';

export const accepted: ThemeProps[] = [
  {theme: neutralTheme, children: null},
  {
    theme: neutralTheme,
    mode: 'dark',
    id: 'theme',
    isHidden: false,
    children: null,
  },
];

export const rejected: ThemeProps[] = [
  // prettier-ignore
  // @ts-expect-error theme is required
  {children: null},
  {
    theme: neutralTheme,
    children: null,
    // prettier-ignore
    // @ts-expect-error mode is a closed set
    mode: 'dim',
  },
  {
    theme: neutralTheme,
    children: null,
    // prettier-ignore
    // @ts-expect-error style is not a prop (layout stays the caller's)
    style: {},
  },
  {
    theme: neutralTheme,
    children: null,
    // prettier-ignore
    // @ts-expect-error xstyle is web-only
    xstyle: {},
  },
  {
    theme: neutralTheme,
    children: null,
    // prettier-ignore
    // @ts-expect-error className is web-only
    className: 'x',
  },
  {
    theme: neutralTheme,
    children: null,
    // prettier-ignore
    // @ts-expect-error onPress is not a core event name
    onPress: () => undefined,
  },
  {
    theme: neutralTheme,
    children: null,
    // prettier-ignore
    // @ts-expect-error testID comes from id
    testID: 'x',
  },
  {
    theme: neutralTheme,
    children: null,
    // prettier-ignore
    // @ts-expect-error accessibilityLabel is not a platform override
    accessibilityLabel: 'x',
  },
  {
    // prettier-ignore
    // @ts-expect-error a runtime defineTheme() object is not a generated ThemeDefinition
    theme: {name: 'ocean', tokens: {'--color-accent': '#0077B6'}},
    children: null,
  },
];
