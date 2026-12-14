// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tabInset.stylex.ts
 * @output `tabInset`: the default inline inset of a tab stop, at each side
 * @position Read by Tab and TabMenu for their own padding, and by TabList's
 *   edge treatment for the inset of its stops, so the edge amount and the
 *   padding have one source. A theme's padding on `tab` or `tab-menu`
 *   replaces it on both.
 */

import * as stylex from '@stylexjs/stylex';

// defineConsts takes static values only, so the spacing token is written as
// the custom property it compiles to.
export const tabInset = stylex.defineConsts({
  inline: 'var(--spacing-3)',
});
