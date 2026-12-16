// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file wordSegments.ts
 * @input A label's text and the provider locale
 * @output Exports `breakUnits`, the text cut into pieces that a wrapped line
 *   may end after, each marked with whether a space comes before it
 * @position Shared by chart text that wraps without measuring the DOM, such
 *   as category axis labels. It owns the one locale-sensitive word
 *   segmentation call in charts.
 *
 * Text with spaces breaks only at its spaces, so a word never breaks inside
 * itself or after a hyphen. Text in a script written without spaces, such as
 * Chinese, Japanese or Thai, also breaks between its words for the locale.
 * Where the platform has no word segmentation, such text breaks between
 * user-perceived characters, and only such text.
 */

export interface BreakUnit {
  /** The piece of text, without the spaces around it. */
  readonly text: string;
  /** Whether a space separates this piece from the piece before it. */
  readonly spaceBefore: boolean;
}

const UNSPACED =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\u3000-\u303f\uff00-\uffef]/u;

const SPACES = /\s+/u;

const graphemes =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, {granularity: 'grapheme'})
    : null;

function splitCharacters(text: string): string[] {
  return graphemes
    ? Array.from(graphemes.segment(text), part => part.segment)
    : Array.from(text);
}

function wordSegmenter(locale: string): {
  segment(text: string): Iterable<{segment: string}>;
} | null {
  if (typeof Intl.Segmenter !== 'function') {
    return null;
  }
  try {
    return new Intl.Segmenter(locale, {granularity: 'word'});
  } catch {
    return null;
  }
}

/**
 * Cuts a run without spaces into pieces at the breaks its unspaced-script
 * characters allow: a break needs an unspaced-script character on one side,
 * so a Latin word inside the run stays whole.
 */
function splitRun(
  run: string,
  pieces: readonly string[],
  spaceBefore: boolean,
): BreakUnit[] {
  const units: BreakUnit[] = [];
  let current = '';
  for (const piece of pieces) {
    if (current === '') {
      current = piece;
      continue;
    }
    const before = Array.from(current).pop() ?? '';
    const after = Array.from(piece)[0] ?? '';
    if (UNSPACED.test(before) || UNSPACED.test(after)) {
      units.push({
        text: current,
        spaceBefore: units.length === 0 && spaceBefore,
      });
      current = piece;
    } else {
      current += piece;
    }
  }
  if (current !== '' || run === '') {
    units.push({text: current, spaceBefore: units.length === 0 && spaceBefore});
  }
  return units;
}

/**
 * The pieces of `text` that a wrapped line may end after, in order. Spaces
 * separate pieces and are not part of any piece.
 */
export function breakUnits(text: string, locale: string): BreakUnit[] {
  const runs = text.split(SPACES).filter(run => run !== '');
  const leadingSpace = SPACES.test(text.charAt(0));
  const segmenter = runs.some(run => UNSPACED.test(run))
    ? wordSegmenter(locale)
    : null;
  const units: BreakUnit[] = [];
  runs.forEach((run, index) => {
    const spaceBefore = index > 0 || leadingSpace;
    if (!UNSPACED.test(run)) {
      units.push({text: run, spaceBefore});
      return;
    }
    const pieces = segmenter
      ? Array.from(segmenter.segment(run), part => part.segment)
      : splitCharacters(run);
    units.push(...splitRun(run, pieces, spaceBefore));
  });
  return units;
}
