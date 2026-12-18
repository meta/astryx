// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file codeBreaks.ts
 * @input The text of a code span in a doc table cell.
 * @output The pieces between its line-break points.
 * @position codePieces.tsx renders table-cell code from these pieces.
 *
 * Code in a doc table cell breaks only between words: at a space, and after
 * a hyphen, a slash, or a dot that ends a word. A hyphen that starts a word,
 * such as the "-" of a "-D" flag or the "--" that starts a token, stays with
 * the text after it.
 */

/**
 * Where a piece ends: at a space; after a hyphen that ends a word; after a
 * slash that ends a path segment; and after a dot that a letter or a slash
 * follows, so a version or a number such as "24.22.1" or "0.5" stays whole.
 */
const BREAK_POINTS =
  /(\s+|(?<=[^\s-]-)(?!-)|(?<=[^\s/]\/)(?=[^\s/])|(?<=[^\s.]\.)(?=[A-Za-z/]))/;

/** A space comes back as a piece of its own. */
export function breakPieces(text: string): string[] {
  return text.split(BREAK_POINTS).filter(piece => piece !== '');
}

export function isSpace(piece: string): boolean {
  return /^\s+$/.test(piece);
}
