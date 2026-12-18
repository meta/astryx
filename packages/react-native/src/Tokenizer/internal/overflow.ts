// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Tokenizer/internal/overflow.ts
 * @input The measured widths of the tokens, the width of their line, the gap between them and the width of the "+N" words
 * @output How many leading tokens fit on one line (core `tokenOverflowBehavior` while the field is not focused)
 * @position Pure helper for Tokenizer (B10); widths come from onLayout, so the count is null until every token was measured.
 */

/** How many leading tokens fit one line beside the "+N" words, from measured widths; null while any width is unknown. */
export function visibleTokenCount(
  widths: ReadonlyArray<number | undefined>,
  available: number,
  gap: number,
  moreWidth: number,
): number | null {
  if (available <= 0 || widths.some(width => width === undefined)) {
    return null;
  }
  const known = widths as ReadonlyArray<number>;
  const total =
    known.reduce((sum, width) => sum + width, 0) +
    gap * Math.max(0, known.length - 1);
  if (total <= available) {
    return known.length;
  }
  let used = 0;
  for (let index = 0; index < known.length; index++) {
    const next = used + (index > 0 ? gap : 0) + (known[index] as number);
    if (next + gap + moreWidth > available) {
      return Math.max(1, index);
    }
    used = next;
  }
  return known.length;
}
