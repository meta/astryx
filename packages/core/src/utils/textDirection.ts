// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file textDirection.ts
 * @input For textDirectionProps, a component's text content (a string, a
 *   number, or a rich node)
 * @output textDirectionProps, cutTextDirection (a cut label's direction),
 *   withTextDirection, isolatedText, cutText, and the `pageAlign` styles
 *   (localeTextStyles, truncatedTextStyles)
 * @position Core-internal helper, not in the package entry: the one owner
 *   of direction decisions for caller text (a locale's own direction comes
 *   from getLocaleDirection). The internal entry
 *   `@astryxdesign/core/internal/text-direction` re-exports cutTextDirection.
 */

import {createElement, type ReactElement, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {hasStrongRightToLeft} from '../i18n/firstStrongDirection';

/**
 * Under a right-to-left page, weak and neutral characters in left-to-right
 * text reorder (`https://` reads `//:https`, `+3` reads `3+`). Plain text
 * with no right-to-left letter therefore lays out left to right. Text with
 * one keeps the page's direction, so a right-to-left label that starts with
 * a Latin word still reads right to left. A rich node is left alone: its
 * caller marks direction on its own content.
 */
export function textDirectionProps(content: ReactNode): {dir?: 'ltr'} {
  if (typeof content !== 'string' && typeof content !== 'number') {
    return {};
  }
  return hasStrongRightToLeft(String(content)) ? {} : {dir: 'ltr'};
}

/**
 * The direction of a label that cuts its own text with an ellipsis. The
 * element's own direction decides which end the ellipsis cuts. Text with no
 * right-to-left letter takes `ltr`, so a Latin label keeps its start on a
 * right-to-left page ("Mon…"). Text whose letters are all right-to-left takes
 * `rtl`, so a Hebrew or Arabic label keeps its start on a left-to-right page.
 * A label that is one number in Arabic-Indic digits takes `ltr`, so it keeps
 * its first digits. Text that mixes both scripts, and a rich node, take no
 * direction and follow the page.
 */
export function cutTextDirection(content: ReactNode): {dir?: 'ltr' | 'rtl'} {
  if (typeof content !== 'string' && typeof content !== 'number') {
    return {};
  }
  const text = String(content);
  if (!hasStrongRightToLeft(text) || ONE_ARABIC_INDIC_NUMBER.test(text)) {
    return {dir: 'ltr'};
  }
  return hasStrongLeftToRight(text) ? {} : {dir: 'rtl'};
}

// One number in Arabic-Indic or extended Arabic-Indic digits. The decimal,
// thousands, date and time separators keep the digits one run, which reads
// left to right, so a cut keeps its first digits. A space, a hyphen or a sign
// splits the run or moves on a right-to-left page, so that text keeps the
// rule above.
const ONE_ARABIC_INDIC_NUMBER =
  /^[\u0660-\u0669\u06F0-\u06F9][\u0660-\u0669\u06F0-\u06F9\u066B\u066C.,/:]*$/;

// Built at runtime, as the shared classifier builds its own: a source build
// may rewrite a regular expression literal with a Unicode property escape.
const LETTER = new RegExp(String.raw`\p{Letter}`, 'u');

// A letter that is not right-to-left. Digits and punctuation do not count,
// so "דוח 2026" is in one script.
function hasStrongLeftToRight(text: string): boolean {
  for (const character of text) {
    if (LETTER.test(character) && !hasStrongRightToLeft(character)) {
      return true;
    }
  }
  return false;
}

/**
 * For an element that cuts its own text with an ellipsis and takes
 * `cutTextDirection`. Put `pageAlign` beside the `dir` so the element keeps
 * the page's alignment.
 */
export const truncatedTextStyles = stylex.create({
  pageAlign: {
    textAlign: stylex.firstThatWorks('match-parent', '-webkit-match-parent'),
  },
});

/**
 * The same `pageAlign` for a field that shows text a locale formats, with
 * the locale's direction as its `dir`. A field's own `dir` would otherwise
 * move its text to the other side. `match-parent` resolves `start` and `end`
 * in the parent's direction, so the text stays at the page's start edge, and
 * a centred `withTextDirection` label stays centred. Chromium supports only
 * the prefixed keyword.
 */
export const localeTextStyles = truncatedTextStyles;

const styles = stylex.create({
  isolate: {
    unicodeBidi: 'isolate',
  },
});

/**
 * The content, inside a `dir="ltr"` span when `textDirectionProps` gives it
 * one. Use it where the direction cannot go on the element that holds the
 * text, because that element's alignment, glyph or corners follow the page.
 * The span changes the text's order only, not its alignment. An empty string
 * gets no span, so it keeps no text line.
 */
export function withTextDirection(content: ReactNode): ReactNode {
  const {dir} = textDirectionProps(content);
  return dir == null || content === ''
    ? content
    : createElement(
        'span',
        {dir, ...stylex.props(truncatedTextStyles.pageAlign)},
        content,
      );
}

/**
 * The text in a span that is isolated from the text around it, so one item's
 * neutral characters (a comma, a digit) never join a neighbour's run. Use it
 * for each item of a list that mixes directions. Without `dir`, the span takes
 * `textDirectionProps`: `ltr` for text with no right-to-left letter, else the
 * surrounding direction, so a right-to-left label that starts with a Latin
 * word still reads right to left. `dir` sets the direction instead, for
 * example the locale's direction for a localized count. The text content, and
 * so the accessible name, stays the same, which bidi control characters would
 * change.
 */
export function isolatedText(
  text: string,
  key?: string | number,
  dir?: 'ltr' | 'rtl',
): ReactElement {
  return createElement(
    'span',
    {
      key,
      dir: dir ?? textDirectionProps(text).dir,
      ...stylex.props(styles.isolate),
    },
    text,
  );
}

/**
 * The text in a span that cuts it with an ellipsis (`style`). Plain text in one
 * script takes its own direction (`cutTextDirection`) with the page's
 * alignment, so a cut label keeps its start on either page.
 */
export function cutText(
  text: ReactNode,
  style: stylex.StyleXStyles,
): ReactElement {
  const {dir} = cutTextDirection(text);
  return createElement(
    'span',
    {
      dir,
      ...stylex.props(style, dir != null && truncatedTextStyles.pageAlign),
    },
    text,
  );
}
