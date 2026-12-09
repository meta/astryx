// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file themeNestingContext.ts
 * @input The shared context factory
 * @output Exports `ThemeNestingContext`, true below a Theme
 * @position Theme plumbing. Theme and useToast's detached toast root both
 *   provide it, so a module that only provides it does not load the theme
 *   runtime.
 */

import {createSharedContext} from '../utils/sharedContext';

/**
 * True below a Theme; the root Theme (no parent context) syncs data-theme
 * to <html>. A detached React root that conceptually sits inside the app
 * (useToast's fallback viewport) provides it as `true` itself, so a Theme
 * rendered in toast content themes its subtree without claiming <html> as
 * if it were the app's root Theme.
 * @internal Not exported from the theme barrel; Theme and useToast import it
 * from this module directly.
 */
export const ThemeNestingContext = createSharedContext(
  'ThemeNestingContext',
  1,
  false,
);
ThemeNestingContext.displayName = 'ThemeNestingContext';
