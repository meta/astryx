// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file textFit.ts
 * @input A text string, a font size and the length the text may take
 * @output Exports `estimateTextWidth`, a conservative drawn-width estimate,
 *   and `fitText`, the text that fits a length, shortened with an ellipsis at
 *   whole user-perceived characters
 * @position Private to Chart's axis titles (`module:Chart/axisTitle`). Other
 *   chart text uses it only once its own record admits it.
 *
 * The estimate gives each user-perceived character a width by its class, in
 * em: narrow Latin glyphs, lowercase letters and digits, capitals, wide Latin
 * glyphs, punctuation, dashes, CJK and fullwidth forms, emoji,
 * Arabic and Hebrew, and Indic and Thai. The class widths are set wide of
 * glyph widths measured in Chrome at 12px, so a whole string usually draws
 * narrower than its estimate. It is a heuristic: another font, a weight, a
 * late font load or browser zoom can draw wider.
 */

const SPACE_EM = 0.25;
const NARROW_EM = 0.4;
const LOWER_EM = 0.62;
const UPPER_EM = 0.78;
const WIDE_LATIN_EM = 0.95;
const PUNCTUATION_EM = 0.85;
const DASH_EM = 1.1;
const WIDE_EM = 1;
const EMOJI_EM = 1.25;
const RIGHT_TO_LEFT_EM = 0.75;
const INDIC_THAI_EM = 0.7;

const ELLIPSIS = '\u2026';

const NARROW = new Set(Array.from('iljI.,:;\'!|frt()[]{}/\\"`-'));
const WIDE_LATIN = new Set(Array.from('mwMW@%'));
const DASHES = new Set(['\u2014', '\u2013', '\u2192', ELLIPSIS]);

const SPACE = /^\s$/u;
const WIDE =
  /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u;
const RIGHT_TO_LEFT = /^[\p{Script=Arabic}\p{Script=Hebrew}]/u;
const INDIC_THAI =
  /^[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Thai}]/u;
const UPPER = /^\p{Lu}/u;
const LOWER = /^[\p{Ll}\p{Lo}\p{Lm}\p{Lt}\p{Nd}\p{M}]/u;
const PUNCTUATION = /^[\p{P}\p{S}]/u;

function characterEm(character: string): number {
  const codePoint = character.codePointAt(0) ?? 0;
  if (SPACE.test(character)) {
    return SPACE_EM;
  }
  if (codePoint >= 0x1f000 || (codePoint >= 0x2600 && codePoint <= 0x27bf)) {
    return EMOJI_EM;
  }
  if (DASHES.has(character)) {
    return DASH_EM;
  }
  if (NARROW.has(character)) {
    return NARROW_EM;
  }
  if (WIDE_LATIN.has(character)) {
    return WIDE_LATIN_EM;
  }
  if (WIDE.test(character)) {
    return WIDE_EM;
  }
  if (RIGHT_TO_LEFT.test(character)) {
    return RIGHT_TO_LEFT_EM;
  }
  if (INDIC_THAI.test(character)) {
    return INDIC_THAI_EM;
  }
  if (UPPER.test(character)) {
    return UPPER_EM;
  }
  if (LOWER.test(character)) {
    return LOWER_EM;
  }
  if (PUNCTUATION.test(character)) {
    return PUNCTUATION_EM;
  }
  return WIDE_EM;
}

const characterSegmenter =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, {granularity: 'grapheme'})
    : null;

/**
 * The text's user-perceived characters. Every browser that Astryx supports
 * has `Intl.Segmenter`. Without it, code points can split a flag, a joined
 * emoji or a combining mark, so the whole text counts as one character: it
 * fits whole, or it draws no glyph.
 */
function splitCharacters(text: string): string[] {
  return characterSegmenter
    ? Array.from(characterSegmenter.segment(text), part => part.segment)
    : [text];
}

// Without a segmenter, splitCharacters returns the whole text as one unit.
// That unit takes the sum of its code points' widths, a combining mark's and
// a joiner's included.
function unitEm(unit: string): number {
  if (characterSegmenter) {
    return characterEm(unit);
  }
  let em = 0;
  for (const codePoint of unit) {
    em += characterEm(codePoint);
  }
  return em;
}

/** The estimated drawn width of `text` at `fontSize` CSS pixels. */
export function estimateTextWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const unit of splitCharacters(text)) {
    em += unitEm(unit);
  }
  return em * fontSize;
}

export interface FittedText {
  /** The text to draw: the whole text, or its leading characters and "…". */
  readonly text: string;
  /** The estimated drawn width of `text`. */
  readonly width: number;
  /** Whether `text` is shortened and ends in an ellipsis. */
  readonly isShortened: boolean;
}

/**
 * The text that fits `length` CSS pixels on one line by the estimate: the
 * whole text, or the most leading whole characters that fit with an
 * ellipsis, then the ellipsis. Returns null when not even one character fits
 * with the ellipsis.
 */
export function fitText(
  text: string,
  length: number,
  fontSize: number,
): FittedText | null {
  const characters = splitCharacters(text);
  const widths = characters.map(character => unitEm(character) * fontSize);
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (total <= length) {
    return {text, width: total, isShortened: false};
  }
  let width = characterEm(ELLIPSIS) * fontSize;
  let kept = 0;
  while (kept < characters.length && width + widths[kept] <= length) {
    width += widths[kept];
    kept++;
  }
  if (kept === 0) {
    return null;
  }
  return {
    text: characters.slice(0, kept).join('') + ELLIPSIS,
    width,
    isShortened: true,
  };
}
