// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file runtimeThemeRules.ts
 * @input The theme rule generator, from defineTheme()
 * @output Exports `provideRuntimeThemeRules` and `runtimeThemeRules`, the
 *   slot through which Theme reaches the generator for a theme that is not
 *   built
 * @position Theme plumbing. Only defineTheme() imports the generator and fills
 *   this slot, so a page whose themes are all built loads no generator. A
 *   theme that is not built comes from defineTheme(), so the slot is full
 *   before any Theme reads it.
 */

import type {
  generateThemeCSS,
  resolvedAdaptationRules,
} from './generateThemeRules';
import {sharedState} from '../utils/sharedRealm';

/** What Theme needs from the generator to apply a theme that is not built. */
export interface RuntimeThemeRules {
  generateThemeCSS: typeof generateThemeCSS;
  resolvedAdaptationRules: typeof resolvedAdaptationRules;
}

// Every copy of Core in the realm shares the slot, so a theme one copy defines
// renders under another copy's Theme.
const slot = sharedState<{rules: RuntimeThemeRules | null}>(
  'theme/runtime-theme-rules/slot',
  1,
  () => ({rules: null}),
);

/** Fills the slot. defineTheme() calls it; the first copy's rules stay. */
export function provideRuntimeThemeRules(rules: RuntimeThemeRules): void {
  slot.rules ??= rules;
}

/** The generator, once defineTheme() has run in this realm, else null. */
export function runtimeThemeRules(): RuntimeThemeRules | null {
  return slot.rules;
}
