// Copyright (c) Meta Platforms, Inc. and affiliates.
'use client';

/**
 * @file theme/themeReducesMotionContext.ts
 * @input Whether a theme above the caller reduces motion for everyone
 * @output ThemeReducesMotionContext
 * @position Internal; Theme provides it beside the reduced-motion mark, and
 *   useMediaQuery reads it, so a query about the setting answers as the
 *   theme says. A module of its own, so useMediaQuery reads it without
 *   importing the mark's owner (reducedMotion.stylex.ts), which imports
 *   useMediaQuery.
 */

import {createSharedContext} from '../utils/sharedContext';

/**
 * True under a theme with `reducedMotion: 'always'` and under every theme
 * nested in one: the mark only adds, so a nested theme does not take it away.
 * Theme provides it beside the DOM mark; useMediaQuery reads it for a hook
 * that holds no element. It loads no theme or StyleX module.
 */
export const ThemeReducesMotionContext = createSharedContext<boolean>(
  'ThemeReducesMotionContext',
  1,
  false,
);
ThemeReducesMotionContext.displayName = 'ThemeReducesMotionContext';
