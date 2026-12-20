// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SyntaxTheme (rn-library.md section 4). No runtime.
import {syntaxThemes} from './generated/syntaxPresets';
import type {SyntaxThemeProps} from './SyntaxTheme';

export const accepted: SyntaxThemeProps[] = [
  {theme: syntaxThemes.githubLight, children: null},
  {
    theme: syntaxThemes.oneDarkPro,
    id: 'syntax',
    isHidden: false,
    children: null,
  },
];

export const rejected: SyntaxThemeProps[] = [
  // prettier-ignore
  // @ts-expect-error theme is required
  {children: null},
  {
    // prettier-ignore
    // @ts-expect-error a preset name is not a definition (pass syntaxThemes.githubLight)
    theme: 'github-light',
    children: null,
  },
  {
    theme: syntaxThemes.nord,
    children: null,
    // prettier-ignore
    // @ts-expect-error style is not a prop
    style: {},
  },
  {
    theme: syntaxThemes.nord,
    children: null,
    // prettier-ignore
    // @ts-expect-error xstyle is web-only
    xstyle: {},
  },
  {
    theme: syntaxThemes.nord,
    children: null,
    // prettier-ignore
    // @ts-expect-error className is web-only
    className: 'x',
  },
  {
    theme: syntaxThemes.nord,
    children: null,
    // prettier-ignore
    // @ts-expect-error onPress is not a core event name
    onPress: () => undefined,
  },
  {
    theme: syntaxThemes.nord,
    children: null,
    // prettier-ignore
    // @ts-expect-error testID comes from id
    testID: 'x',
  },
  {
    theme: syntaxThemes.nord,
    children: null,
    // prettier-ignore
    // @ts-expect-error accessibilityLabel is not a platform override
    accessibilityLabel: 'x',
  },
];
