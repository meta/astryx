// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file codeBreaks.ts
 * @input The text of a code span in a doc table cell.
 * @output The pieces between its line-break points.
 * @position codePieces.tsx renders table-cell code from these pieces.
 */

/**
 * Where a piece ends: at a space, and after a hyphen, a slash, or a dot that
 * ends a word, that is, one that follows a letter, a digit, "_" or a closing
 * bracket, or for a slash also ">", as in "<cache>/". A hyphen or a dot that
 * starts a word stays with it, as in "-D", "--strict", "translate(-50%)" or
 * "~/.config". A dot ends a word only before a letter, so a version or a
 * number such as "24.22.1" or "0.5" stays whole.
 */
const WORD_END = String.raw`[\p{L}\p{N}_)\]}]`;
const BREAK_POINTS = new RegExp(
  String.raw`(\s+|(?<=${WORD_END}-)(?!-)|(?<=[\p{L}\p{N}_)\]}>]\/)(?=[^\s/])|(?<=${WORD_END}\.)(?=[A-Za-z]))`,
  'u',
);

/** A space comes back as a piece of its own. */
export function breakPieces(text: string): string[] {
  return text.split(BREAK_POINTS).filter(piece => piece !== '');
}

export function isSpace(piece: string): boolean {
  return /^\s+$/.test(piece);
}
