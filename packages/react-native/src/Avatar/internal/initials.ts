// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Avatar/internal/initials.ts
 * @input A person's or team's name
 * @output The avatar initials: the first letter, digit or emoji of the first and last words (core Avatar anatomy)
 * @position Private to Avatar. Punctuation is skipped; a name with no letter, digit or emoji gives '' (the
 *   default silhouette is drawn instead).
 */
import {intlConstructor} from '../../i18n/intlSupport';
import type {TextStyle} from 'react-native';

const VISIBLE = /[\p{L}\p{N}\p{Extended_Pictographic}]/u;

type Segmenter = {segment(input: string): Iterable<{segment: string}>};
type SegmenterConstructor = new (
  locale?: string,
  options?: {granularity: 'grapheme'},
) => Segmenter;

/**
 * One grapheme segmenter for the whole module (it takes no locale here, so one serves every name), made on first use:
 * a list of avatars once built one per word on every render. `null` when the engine has no Intl.Segmenter.
 */
let segmenter: Segmenter | null | undefined;
function graphemeSegmenter(): Segmenter | null {
  if (segmenter === undefined) {
    const Ctor = intlConstructor<SegmenterConstructor>('Segmenter');
    segmenter = Ctor ? new Ctor(undefined, {granularity: 'grapheme'}) : null;
  }
  return segmenter;
}

/** Grapheme clusters when the engine has Intl.Segmenter (emoji sequences stay whole), else code points. */
function graphemes(word: string): string[] {
  const s = graphemeSegmenter();
  return s
    ? Array.from(s.segment(word), part => part.segment)
    : Array.from(word);
}

function firstVisible(word: string): string | undefined {
  return graphemes(word).find(part => VISIBLE.test(part));
}

/**
 * Initials already worked out, by locale and name: the same people recur across rows and renders. A memory bound
 * only (the oldest entry goes past it); every name still gets its initials.
 */
const CACHE_LIMIT = 512;
const cache = new Map<string, string>();

function computeInitials(name: string, locale?: string): string {
  const marks = name
    .trim()
    .split(/\s+/)
    .map(firstVisible)
    .filter((mark): mark is string => mark !== undefined);
  if (marks.length === 0) {
    return '';
  }
  const picked =
    marks.length === 1 ? [marks[0]!] : [marks[0]!, marks[marks.length - 1]!];
  return picked.join('').toLocaleUpperCase(locale);
}

export function initialsOf(name: string | undefined, locale?: string): string {
  if (!name) {
    return '';
  }
  const key = `${locale ?? ''}\u0000${name}`;
  const known = cache.get(key);
  if (known !== undefined) {
    return known;
  }
  const initials = computeInitials(name, locale);
  if (cache.size >= CACHE_LIMIT) {
    cache.delete(cache.keys().next().value as string);
  }
  cache.set(key, initials);
  return initials;
}

/** Test seam: forget the cached segmenter and initials (a test that swaps Intl.Segmenter). */
export function resetInitialsCache(): void {
  segmenter = undefined;
  cache.clear();
}

/**
 * The initials' type at the system text size `fontScale`, so they draw at their share of the frame (Avatar.styles.ts,
 * 40 %) at every text size. The frame is an image size and does not grow with the setting; React Native grows the
 * initials' type with it (font scaling stays on, as for all words in this library), so at a large size they ran past a
 * small avatar ("K…") or were cut to nothing. Dividing by the scale React Native will apply keeps the drawn size the
 * frame's share. The accessible name (the person's name) is unaffected and follows the text size as any label does.
 */
export function initialsAtTextSize(
  style: TextStyle,
  fontScale: number,
): TextStyle | null {
  if (
    !(fontScale > 0) ||
    fontScale === 1 ||
    typeof style.fontSize !== 'number'
  ) {
    return null;
  }
  return {
    fontSize: style.fontSize / fontScale,
    ...(typeof style.lineHeight === 'number'
      ? {lineHeight: style.lineHeight / fontScale}
      : null),
  };
}
