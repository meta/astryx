// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/wordBreak.ts
 * @input A label and the lines its Text laid out (onTextLayout)
 * @output breaksInsideAWord: whether the platform broke the label inside a word
 * @position SegmentedControlItem (a broken word switches the track to wrapping) and ButtonFrame (a broken word steps
 *   the label's type down until the word fits)
 */

/**
 * Whether a laid-out label broke inside a word: walking the label through its lines (a platform may or may not keep a
 * line's trailing space), a break that falls between two letters or digits of the label is inside a word; one at a
 * space, or after a hyphen or slash, is a word break.
 */
export function breaksInsideAWord(
  label: string,
  lines: readonly string[],
): boolean {
  let position = 0;
  for (let index = 0; index < lines.length - 1; index += 1) {
    const words = lines[index]!.trim();
    if (words === '') {
      continue;
    }
    const at = label.indexOf(words, position);
    if (at < 0) {
      return false;
    } // the platform reshaped the text (a ligature, a soft hyphen): no claim
    const end = at + words.length;
    if (
      /[\p{L}\p{N}]/u.test(label.charAt(end - 1)) &&
      /[\p{L}\p{N}]/u.test(label.charAt(end))
    ) {
      return true;
    }
    position = end;
  }
  return false;
}
