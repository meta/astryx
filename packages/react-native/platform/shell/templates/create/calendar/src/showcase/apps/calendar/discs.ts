// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Day-disc geometry shared by the Day strip and the Week header: a week is one row of seven fixed columns (as Calendar's
 * own), so a day's marker and numeral are bounded by their column, never by the text size alone.
 */

/** A numeral's advance in ems: tabular digits about 0.62 em (SF Pro semibold, rounded up), other characters a full em. */
const DIGIT_EM = 0.65;

/**
 * The most the reader's text size may grow the numeral (maxFontSizeMultiplier): the largest growth at which the numeral,
 * at the type's base size and line height, still fits `innerWidth` across and `height` tall. Never below 1 (the default
 * size always draws, and wraps rather than cuts if a locale's numeral is wider than the column at that size).
 */
export function numeralCap(
  numeral: string,
  innerWidth: number,
  height: number,
  fontSize: number | undefined,
  lineHeight: number | undefined,
): number {
  const size = fontSize ?? 17;
  const ems = [...numeral].reduce(
    (sum, ch) =>
      sum +
      (/[0-9\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]/.test(ch) ? DIGIT_EM : 1),
    0,
  );
  const byWidth = ems > 0 ? innerWidth / (ems * size) : Infinity;
  const byHeight = height / (lineHeight ?? size * 1.2);
  return Math.max(1, Math.min(byWidth, byHeight));
}

/** One of seven columns: a row's width less its leading inset and side padding, split seven ways. */
export function stripColumnWidth(
  stripWidth: number,
  sidePadding: number,
  leadingInset = 0,
): number {
  return Math.max(0, stripWidth - leadingInset - sidePadding * 2) / 7;
}

/**
 * The day disc's side: its size at the reader's text size, capped once the row has been measured by its column less a
 * gap (half on each side), so a selected marker never meets the next day's numeral.
 */
export function discSide(
  scaledSide: number,
  columnWidth: number | undefined,
  gap: number,
): number {
  return columnWidth === undefined || columnWidth <= 0
    ? scaledSide
    : Math.min(scaledSide, Math.max(0, columnWidth - gap));
}
