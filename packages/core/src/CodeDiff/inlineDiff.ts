// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file inlineDiff.ts
 * @input Two lines of text: a removed line and the added line that replaced it
 * @output Exports diffInlineRanges and InlineRange: the changed character
 *   ranges on each side, for word- or character-level highlighting
 * @position Core helper used by CodeDiff's inline change highlighting
 *
 * Compares the two lines' tokens with the same edit script as the line diff.
 * A token is a word, a whitespace run or one other character, or one
 * character in `char` mode. It reports what falls outside the common tokens
 * on each side. Pure and synchronous.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/CodeDiff/inlineDiff.test.ts
 * - /packages/core/src/CodeDiff/CodeDiff.tsx (the caller)
 */

import {MAX_EDIT_DISTANCE, editScript} from './diffTexts';

/** Half-open `[start, end)` character range within one line. */
export type InlineRange = readonly [start: number, end: number];

/** How finely to compare a pair of lines. */
export type InlineDiffGranularity = 'word' | 'char';

export interface InlineDiffResult {
  /** Changed ranges in the removed (old) line. */
  old: InlineRange[];
  /** Changed ranges in the added (new) line. */
  new: InlineRange[];
}

/**
 * Upper bound on tokens × tokens. Beyond it a pair is reported as having no
 * inline ranges, so a very long minified line cannot stall rendering. Its row
 * tint still marks it as changed.
 */
const MAX_CELLS = 250_000;

const EMPTY: InlineDiffResult = {old: [], new: []};

interface Piece {
  text: string;
  start: number;
  end: number;
}

// Built at runtime rather than written as a literal: see
// utils/unicodeDigits.ts (Babel's property-escape transform).
//
// These scripts put no spaces between words, so a run of their letters can be
// a whole sentence. Each character stays its own token.
const UNSPACED = [
  'Han',
  'Hiragana',
  'Katakana',
  'Thai',
  'Lao',
  'Khmer',
  'Myanmar',
]
  .map(script => `\\p{Script_Extensions=${script}}`)
  .join('');
// A word starts with a letter, digit, or underscore. Combining marks and
// zero-width joiners only continue one, so an emoji's own never start a word.
const WORD_PATTERN = new RegExp(
  `(?![${UNSPACED}])[\\p{L}\\p{Nd}_]` +
    `(?:(?![${UNSPACED}])[\\p{L}\\p{M}\\p{Nd}_\\u200C\\u200D])*` +
    '|\\s+|\\S',
  'gu',
);

function split(line: string, granularity: InlineDiffGranularity): Piece[] {
  if (granularity === 'char') {
    // Code points, with UTF-16 offsets so ranges index the string directly.
    let offset = 0;
    return Array.from(line, text => {
      const start = offset;
      offset += text.length;
      return {text, start, end: offset};
    });
  }
  const pieces: Piece[] = [];
  for (const match of line.matchAll(WORD_PATTERN)) {
    const start = match.index ?? 0;
    pieces.push({text: match[0], start, end: start + match[0].length});
  }
  return pieces;
}

function isBlank(text: string): boolean {
  return text.trim() === '';
}

/**
 * Merge the changed pieces into ranges. Adjacent pieces join. In word mode,
 * so do two changes that only whitespace separates. So `a b` → `c d` reads
 * as one change rather than two with a gap. Ranges of only whitespace
 * (re-indentation) are dropped: a highlighted blank says little.
 */
function toRanges(
  pieces: Piece[],
  changed: boolean[],
  granularity: InlineDiffGranularity,
): InlineRange[] {
  const ranges: [number, number][] = [];
  let i = 0;
  while (i < pieces.length) {
    if (!changed[i]) {
      i++;
      continue;
    }
    const start = pieces[i].start;
    let end = pieces[i].end;
    i++;
    while (i < pieces.length) {
      if (changed[i]) {
        end = pieces[i].end;
        i++;
        continue;
      }
      // Bridge one unchanged whitespace run between two changes.
      if (
        granularity === 'word' &&
        isBlank(pieces[i].text) &&
        i + 1 < pieces.length &&
        changed[i + 1]
      ) {
        end = pieces[i + 1].end;
        i += 2;
        continue;
      }
      break;
    }
    if (
      pieces.some(p => p.start >= start && p.end <= end && !isBlank(p.text))
    ) {
      ranges.push([start, end]);
    }
  }
  return ranges;
}

/**
 * Below this share of the shorter line's non-whitespace characters in
 * common, two paired lines are treated as unrelated. Highlighting most of
 * both would say no more than the row tint.
 */
const MIN_SHARED_RATIO = 0.5;

function contentLength(pieces: Piece[]): number {
  let length = 0;
  for (const piece of pieces) {
    if (!isBlank(piece.text)) {
      length += piece.text.length;
    }
  }
  return length;
}

/**
 * The changed ranges of a removed line and the added line that replaced it.
 * Returns no ranges when the lines are mostly different: less than half of
 * the shorter line's non-whitespace text in common. The whole line changed
 * then, which the row tint already says. Also returns none when the lines
 * are too long to compare.
 */
export function diffInlineRanges(
  oldLine: string,
  newLine: string,
  granularity: InlineDiffGranularity,
): InlineDiffResult {
  if (oldLine === newLine) {
    return EMPTY;
  }
  const a = split(oldLine, granularity);
  const b = split(newLine, granularity);
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0 || n * m > MAX_CELLS) {
    return EMPTY;
  }

  const script = editScript(
    a.map(piece => piece.text),
    b.map(piece => piece.text),
  );
  if (script.isReplacedBlock) {
    return EMPTY;
  }
  // `editScript` skips the edit limit for a one-sided middle, so this check
  // applies it.
  const kept = script.ops.filter(op => op.kind === 'context').length;
  if (n + m - 2 * kept > MAX_EDIT_DISTANCE) {
    return EMPTY;
  }
  const oldChanged = new Array<boolean>(n).fill(true);
  const newChanged = new Array<boolean>(m).fill(true);
  let shared = 0;
  for (const op of script.ops) {
    if (op.kind === 'context') {
      oldChanged[op.a] = false;
      newChanged[op.b] = false;
      if (!isBlank(a[op.a].text)) {
        shared += a[op.a].text.length;
      }
    }
  }
  const shorter = Math.min(contentLength(a), contentLength(b));
  if (shared === 0 || shared < shorter * MIN_SHARED_RATIO) {
    return EMPTY;
  }
  return {
    old: toRanges(a, oldChanged, granularity),
    new: toRanges(b, newChanged, granularity),
  };
}
