// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CodeBlock/internal/readWindow.ts
 * @input The block's raw lines and a reading position (a line and, inside a long line, a character offset)
 * @output The page a screen reader reads there (its lines or one line's character window, and its place), and the
 *   positions of the next, previous, first and last pages
 * @position Private to CodeBlock (its adjustable accessibility value). A page holds whole lines
 *   up to READ_WINDOW_LINES lines and READ_WINDOW_CHARS characters, whichever comes first. A line longer than the
 *   character budget is read in windows of READ_WINDOW_CHARS characters, from its start, before the next line. A page
 *   that starts inside a line holds only that line's characters. Both bounds are tuning constants for how much one swipe
 *   reads, not caps: every character is reachable by paging, and copy still takes the whole code. Pure: no React.
 */

/** Lines a page holds at most (one increment / decrement). */
export const READ_WINDOW_LINES = 40;
/** Characters a page holds at most; a longer line is read in windows of this many characters. */
export const READ_WINDOW_CHARS = 4000;

export interface ReadPosition {
  /** The line (0-based index into the block's lines). */
  readonly line: number;
  /** The character offset inside that line where the page starts (0 for a line's start). */
  readonly char: number;
}

export type ReadPlace =
  /** Whole lines `first`..`last` (0-based, inclusive). */
  | {readonly kind: 'lines'; readonly first: number; readonly last: number}
  /** One line's characters `from`..`to` (0-based, `to` exclusive) out of `length`. */
  | {
      readonly kind: 'chars';
      readonly line: number;
      readonly from: number;
      readonly to: number;
      readonly length: number;
    };

export interface ReadPage {
  readonly place: ReadPlace;
  /** The page's text: its lines joined by newlines, or the line's character window. */
  readonly text: string;
}

const clampLine = (lines: readonly string[], line: number) =>
  Math.max(0, Math.min(line, lines.length - 1));

/** The page that starts at `at`. */
export function readPage(lines: readonly string[], at: ReadPosition): ReadPage {
  if (lines.length === 0) {
    return {place: {kind: 'lines', first: 0, last: -1}, text: ''};
  }
  const line = clampLine(lines, at.line);
  const raw = lines[line]!;
  const char = Math.max(0, Math.min(at.char, Math.max(0, raw.length - 1)));
  // Inside a line, or a line longer than the budget: that line's character window.
  if (char > 0 || raw.length > READ_WINDOW_CHARS) {
    const to = Math.min(raw.length, char + READ_WINDOW_CHARS);
    return {
      place: {kind: 'chars', line, from: char, to, length: raw.length},
      text: raw.slice(char, to),
    };
  }
  // Whole lines while both bounds hold; a line that would pass the character budget starts the next page.
  let last = line;
  let chars = raw.length;
  while (last + 1 < lines.length && last + 1 - line < READ_WINDOW_LINES) {
    const next = lines[last + 1]!;
    if (
      next.length > READ_WINDOW_CHARS ||
      chars + 1 + next.length > READ_WINDOW_CHARS
    ) {
      break;
    }
    chars += 1 + next.length;
    last += 1;
  }
  return {
    place: {kind: 'lines', first: line, last},
    text: lines.slice(line, last + 1).join('\n'),
  };
}

/** Where the page after `at` starts; `at` itself at the end. */
export function nextPage(
  lines: readonly string[],
  at: ReadPosition,
): ReadPosition {
  const page = readPage(lines, at);
  const place = page.place;
  if (place.kind === 'chars') {
    if (place.to < place.length) {
      return {line: place.line, char: place.to};
    }
    return place.line + 1 < lines.length
      ? {line: place.line + 1, char: 0}
      : {line: place.line, char: place.from};
  }
  return place.last + 1 < lines.length
    ? {line: place.last + 1, char: 0}
    : {line: place.first, char: 0};
}

/**
 * Where the page before `at` starts (the page that ends just before it); `at` itself at the start. `at.line` may be
 * `lines.length` (just past the last line: `lastPage`).
 */
export function previousPage(
  lines: readonly string[],
  at: ReadPosition,
): ReadPosition {
  if (lines.length === 0) {
    return {line: 0, char: 0};
  }
  const line = Math.max(0, Math.min(at.line, lines.length));
  // Inside a long line: the window before (windows sit at multiples of the budget from the line's start).
  if (at.char > 0 && line < lines.length) {
    return {
      line,
      char:
        Math.max(0, Math.ceil(at.char / READ_WINDOW_CHARS) - 1) *
        READ_WINDOW_CHARS,
    };
  }
  if (line === 0) {
    return {line: 0, char: 0};
  }
  const before = lines[line - 1]!;
  // The line before is long: its last character window.
  if (before.length > READ_WINDOW_CHARS) {
    return {
      line: line - 1,
      char:
        Math.floor((before.length - 1) / READ_WINDOW_CHARS) * READ_WINDOW_CHARS,
    };
  }
  // Whole lines back while both bounds hold.
  let first = line - 1;
  let chars = before.length;
  while (first - 1 >= 0 && line - (first - 1) <= READ_WINDOW_LINES) {
    const previous = lines[first - 1]!;
    if (
      previous.length > READ_WINDOW_CHARS ||
      chars + 1 + previous.length > READ_WINDOW_CHARS
    ) {
      break;
    }
    chars += 1 + previous.length;
    first -= 1;
  }
  return {line: first, char: 0};
}

/** Where the last page starts. */
export function lastPage(lines: readonly string[]): ReadPosition {
  return lines.length === 0
    ? {line: 0, char: 0}
    : previousPage(lines, {line: lines.length, char: 0});
}
