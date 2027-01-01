// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file markdownHeading.ts
 * @input Uses lexical (text nodes) and @lexical/markdown (Lexical's HEADING
 *   element transformer).
 * @output Exports HEADING_MARKERS, Lexical's heading transformer reading an
 *   ATX heading marker and its closing `#`s as CommonMark does.
 * @position Part of DEFAULT_TRANSFORMERS (markdownTable.ts) in place of
 *   Lexical's HEADING, whose pattern allows no indentation and keeps the
 *   closing `#`s as text. Matches core Markdown's ATX headings (CommonMark
 *   0.31 §4.2). Typing shortcuts keep Lexical's own trigger: `# ` makes a
 *   heading. Text that starts like a marker, or ends a heading like its
 *   closing `#`s, is escaped on export by markdownSource.ts.
 */

import {HEADING, type ElementTransformer} from '@lexical/markdown';
import {$isTextNode} from 'lexical';

/** Lexical's own heading marker, which the typing shortcut keeps using. */
const SHORTCUT_MARKER = /^(#{1,6})\s/;

const isSpaceOrTab = (character: string | undefined) =>
  character === ' ' || character === '\t';

/**
 * Where a heading's closing `#`s start in its text, or -1: a run of any length
 * after a space or tab, or alone, with only spaces or tabs after it. It is
 * markup, so `## Setup ##` reads "Setup"; the `#` of `C#` follows a letter, so
 * it is text. Scans from the end, so a long run of spaces costs one pass.
 */
export function closingRunStart(text: string): number {
  let end = text.length;
  while (isSpaceOrTab(text[end - 1])) {
    end--;
  }
  let start = end;
  while (text[start - 1] === '#') {
    start--;
  }
  return start < end && (start === 0 || isSpaceOrTab(text[start - 1]))
    ? start
    : -1;
}

/**
 * An ATX heading marker: up to three spaces of indentation, then one to six
 * `#` and a space, so `   # h` imports as a heading, as in core Markdown. A
 * typed line becomes a heading only at Lexical's own `# `, so typing
 * `   # ` changes nothing new.
 */
export const HEADING_MARKERS: ElementTransformer = {
  ...HEADING,
  regExp: /^ {0,3}(#{1,6})\s/,
  replace: (parentNode, children, match, isImport) => {
    if (!isImport && !SHORTCUT_MARKER.test(match[0])) {
      return false;
    }
    // On import, the rest of the line is one text node. Escapes are still
    // stand-ins here, so an escaped `#` never ends a closing run.
    const last = children.at(-1);
    const run =
      isImport && $isTextNode(last)
        ? closingRunStart(last.getTextContent())
        : -1;
    if (run !== -1 && $isTextNode(last)) {
      const text = last.getTextContent();
      let end = run;
      while (isSpaceOrTab(text[end - 1])) {
        end--;
      }
      last.setTextContent(text.slice(0, end));
    }
    return HEADING.replace(parentNode, children, match, isImport);
  },
};
