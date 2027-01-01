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
 *   heading. Text that starts like a marker is escaped on export by
 *   markdownSource.ts.
 */

import {HEADING, type ElementTransformer} from '@lexical/markdown';
import {$isTextNode} from 'lexical';

/** Lexical's own heading marker, which the typing shortcut keeps using. */
const SHORTCUT_MARKER = /^(#{1,6})\s/;

/**
 * A heading's closing `#`s: a run of any length after a space or tab, or alone,
 * with only spaces or tabs after it. It is markup, so `## Setup ##` reads
 * "Setup"; the `#` of `C#` follows a letter, so it is text.
 */
const CLOSING_RUN = /(^|[ \t]+)#+[ \t]*$/;

/**
 * An ATX heading marker: up to three spaces of indentation, then one to six
 * `#` and a space, so `   # h` imports as a heading, as in core Markdown. A
 * typed line becomes a heading only at Lexical's own `# `, so typing
 * `   # ` changes nothing new.
 */
export const HEADING_MARKERS: ElementTransformer = {
  ...HEADING,
  // Heading text that ends like a closing run gets its first `#` escaped, so
  // it reads back as text.
  export: (node, exportChildren) =>
    HEADING.export(node, exportChildren)?.replace(
      /([ \t])(#+[ \t]*)$/,
      '$1\\$2',
    ) ?? null,
  regExp: /^ {0,3}(#{1,6})\s/,
  replace: (parentNode, children, match, isImport) => {
    if (!isImport && !SHORTCUT_MARKER.test(match[0])) {
      return false;
    }
    // On import the line after the marker is one text node, before escapes
    // and inline formats are read, so `\#` still shows as escaped here.
    const last = children.at(-1);
    if (isImport && $isTextNode(last)) {
      last.setTextContent(last.getTextContent().replace(CLOSING_RUN, ''));
    }
    return HEADING.replace(parentNode, children, match, isImport);
  },
};
