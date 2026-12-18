// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file codeBreaks.ts
 * @input The text of a code span in a doc table cell.
 * @output The pieces between its line-break points.
 * @position codePieces.tsx renders table-cell code from these pieces.
 *
 * Code in a doc table cell breaks only at a space and after a hyphen that
 * ends a word. A hyphen that starts a word, such as the "-" of a "-D" flag
 * or the "--" that starts a token, stays with the text after it.
 */

/** A space comes back as a piece of its own. */
export function breakPieces(text: string): string[] {
  return text.split(/(\s+|(?<=[^\s-]-)(?!-))/).filter(piece => piece !== '');
}

export function isSpace(piece: string): boolean {
  return /^\s+$/.test(piece);
}
