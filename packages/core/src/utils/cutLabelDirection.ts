// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cutLabelDirection.ts
 * @input A Text or Heading label that cuts its own text to one line
 * @output cutLabelDirection (the label's direction: `ltr`, `rtl` or none) and
 *   cutLabelStyles (the page's alignment beside that direction)
 * @position Text and Heading only. A short range test keeps this module
 *   small, so they load it without the full classifier. Other labels that cut
 *   their own text take cutTextDirection from textDirection.ts.
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

// The blocks of the right-to-left scripts and the two supplementary
// right-to-left ranges. On every assigned letter this test agrees with the
// full classifier (firstStrongDirection.ts).
const RIGHT_TO_LEFT =
  /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;

// Built at runtime: a source build may rewrite a regular expression literal
// with a Unicode property escape.
const LETTER = new RegExp(String.raw`\p{Letter}`, 'u');

/**
 * The direction of a one-line Text or Heading label, decided by its letters.
 * The element's own direction decides which end the ellipsis cuts. Letters
 * that are all left-to-right give `ltr`, so a Latin label keeps its start on
 * a right-to-left page ("Mon…"). Letters that are all right-to-left give
 * `rtl`, so a Hebrew or Arabic label keeps its start on a left-to-right page.
 * A label with no letter, text with letters of both directions, and a rich
 * node take no direction and follow the page.
 */
export function cutLabelDirection(content: ReactNode): {dir?: 'ltr' | 'rtl'} {
  if (typeof content !== 'string' && typeof content !== 'number') {
    return {};
  }
  let hasRightToLeft = false;
  let hasLeftToRight = false;
  for (const character of String(content)) {
    if (!LETTER.test(character)) {
      continue;
    }
    if (RIGHT_TO_LEFT.test(character)) {
      hasRightToLeft = true;
    } else {
      hasLeftToRight = true;
    }
  }
  if (hasRightToLeft === hasLeftToRight) {
    return {};
  }
  return {dir: hasRightToLeft ? 'rtl' : 'ltr'};
}

/**
 * For a Text or Heading that takes `cutLabelDirection`. Put `pageAlign` beside
 * the `dir` so the element keeps the page's alignment.
 */
export const cutLabelStyles = stylex.create({
  pageAlign: {
    textAlign: stylex.firstThatWorks('match-parent', '-webkit-match-parent'),
  },
});
