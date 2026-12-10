// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file isDefinedTheme.ts
 * @input A value
 * @output Exports `isDefinedTheme`, whether the value is a theme
 * @position Theme plumbing. Theme checks its `theme` prop with it. It lives
 *   apart from defineTheme.ts, so Theme does not load defineTheme() and the
 *   theme rule generator it brings.
 */

import type {DefinedTheme} from './defineTheme';

/** Check if a theme object was created with defineTheme */
export function isDefinedTheme(theme: unknown): theme is DefinedTheme {
  return (
    typeof theme === 'object' &&
    theme !== null &&
    'name' in theme &&
    'tokens' in theme &&
    !('styles' in theme)
  );
}
