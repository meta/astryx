// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file stripInvertedAlias.ts
 * @input Generated theme CSS
 * @output The same CSS without the match for surfaces marked `inverted`
 * @position Test helper for theme-rule tests that read a side's own selectors
 */

const ALIAS = ', [data-astryx-media="inverted"]';

/**
 * Removes the `inverted` surface match from each side selector, so a test of
 * another rule reads the side's own selector, `:is(own, inverted…)` → `own`.
 */
export function stripInvertedAlias(css: string): string {
  let out = css;
  for (let at = out.indexOf(ALIAS); at !== -1; at = out.indexOf(ALIAS)) {
    let depth = 0;
    let start = at;
    while (start > 0) {
      start -= 1;
      const char = out[start];
      if (char === ')') {
        depth += 1;
      } else if (char === '(') {
        if (depth === 0) {
          break;
        }
        depth -= 1;
      }
    }
    // `start` is the `(` of the `:is(` that holds both selectors.
    let end = at;
    depth = 0;
    while (end < out.length) {
      const char = out[end];
      if (char === '(') {
        depth += 1;
      } else if (char === ')') {
        if (depth === 0) {
          break;
        }
        depth -= 1;
      }
      end += 1;
    }
    const own = out.slice(start + 1, at);
    out = out.slice(0, start - ':is'.length) + own + out.slice(end + 1);
  }
  return out;
}
