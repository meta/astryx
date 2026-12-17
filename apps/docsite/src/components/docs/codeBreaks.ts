// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file codeBreaks.ts
 * @input The text of a code span or a table cell.
 * @output The pieces between its line-break points.
 * @position codePieces.tsx renders table-cell code from these pieces;
 *   tableColumnFloors.ts sizes doc table columns from them.
 *
 * Code in a doc table cell breaks only at a space and after a hyphen. A run
 * of hyphens, such as the "--" that starts a token, stays with the text
 * after it.
 */

/** A space comes back as a piece of its own. */
export function breakPieces(text: string): string[] {
  return text.split(/(\s+|(?<=[^-]-)(?!-))/).filter(piece => piece !== '');
}

export function isSpace(piece: string): boolean {
  return /^\s+$/.test(piece);
}
