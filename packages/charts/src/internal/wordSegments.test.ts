// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file wordSegments.test.ts
 * @input Uses vitest and wordSegments; the expected pieces are written out by
 *   hand, and the unspaced cases check that the pieces rebuild the text
 * @output Tests that spaced text breaks only at spaces, hyphens never break,
 *   Chinese, Japanese and Thai text breaks at word boundaries for the locale,
 *   a Latin word inside unspaced text stays whole, and a platform without
 *   word segmentation breaks only unspaced text between characters: between
 *   grapheme clusters when Core's splitter has a grapheme segmenter, else
 *   between code points
 * @position Colocated test for internal/wordSegments.ts
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {breakUnits} from './wordSegments';

afterEach(() => {
  vi.unstubAllGlobals();
});

const texts = (text: string, locale = 'en') =>
  breakUnits(text, locale).map(unit => unit.text);

describe('breakUnits (FR6)', () => {
  it('breaks spaced text only at its spaces', () => {
    expect(breakUnits('North  America West', 'en')).toEqual([
      {text: 'North', spaceBefore: false},
      {text: 'America', spaceBefore: true},
      {text: 'West', spaceBefore: true},
    ]);
  });

  it('keeps a hyphenated word whole', () => {
    expect(texts('Year-over-year growth')).toEqual([
      'Year-over-year',
      'growth',
    ]);
  });

  it('breaks Japanese text at its words for the locale', () => {
    // 製品 "product", カテゴリー "category", 管理 "management".
    expect(texts('製品カテゴリー管理', 'ja')).toEqual([
      '製品',
      'カテゴリー',
      '管理',
    ]);
  });

  it('breaks Thai text at its words for the locale, not between every character', () => {
    // สวัสดี "hello", ครับ the polite particle.
    expect(texts('สวัสดีครับ', 'th')).toEqual(['สวัสดี', 'ครับ']);
  });

  it('keeps a Latin word inside unspaced text whole', () => {
    const units = texts('iPhone用ケース', 'ja');
    expect(units).toContain('iPhone');
    expect(units.join('')).toBe('iPhone用ケース');
  });

  it('joins pieces by the code points at their ends, surrogate pairs included', () => {
    // U+2000B is a Han character outside the Basic Multilingual Plane.
    expect(texts('\u{2000B}abc', 'zh')).toEqual(['\u{2000B}', 'abc']);
    expect(texts('abc\u{2000B}', 'zh')).toEqual(['abc', '\u{2000B}']);
    expect(texts('漢abc-def-ghi字', 'zh')).toEqual(['漢', 'abc-def-ghi', '字']);
    expect(texts('製品iPhone15カテゴリー', 'ja')).toEqual([
      '製品',
      'iPhone15',
      'カテゴリー',
    ]);
  });

  it('reads a long Latin token in unspaced text a bounded number of times', () => {
    // Count the characters that Array.from walks over strings: the first
    // version re-read the growing token for every piece, about n squared.
    const text = '漢' + 'abc-'.repeat(2000);
    const from = Array.from;
    let walked = 0;
    const spy = vi.spyOn(Array, 'from').mockImplementation(((
      source: unknown,
      ...rest: unknown[]
    ) => {
      if (typeof source === 'string') {
        walked += source.length;
      }
      return (from as (...args: unknown[]) => unknown[])(source, ...rest);
    }) as typeof Array.from);
    try {
      const pieces = texts(text, 'zh');
      expect(pieces).toEqual(['漢', 'abc-'.repeat(2000)]);
    } finally {
      spy.mockRestore();
    }
    expect(walked).toBeLessThan(4 * text.length);
  });

  it('returns no piece for empty text', () => {
    expect(breakUnits('', 'en')).toEqual([]);
  });

  describe('without word segmentation', () => {
    // A platform without Intl word segmentation. Core's grapheme segmenter
    // was made when its module loaded, so it still splits graphemes.
    function stubWithoutSegmenter() {
      vi.stubGlobal('Intl', {});
    }

    it('breaks unspaced text between characters', () => {
      stubWithoutSegmenter();
      expect(texts('製品', 'ja')).toEqual(['製', '品']);
    });

    it('keeps spaced text and Latin words whole', () => {
      stubWithoutSegmenter();
      expect(texts('Year-over-year growth')).toEqual([
        'Year-over-year',
        'growth',
      ]);
      expect(texts('iPhone用', 'ja')).toEqual(['iPhone', '用']);
    });

    it('keeps a base character and its combining mark together', () => {
      stubWithoutSegmenter();
      // か and the combining voiced mark U+3099 are one character, が.
      expect(texts('か\u3099き', 'ja')).toEqual(['か\u3099', 'き']);
    });
  });

  describe('without Intl.Segmenter at all', () => {
    // Core's splitter captures its segmenter when it loads, so each case
    // loads a fresh copy of both modules under the stub.
    async function loadWithoutSegmenter() {
      vi.resetModules();
      vi.stubGlobal('Intl', {});
      return import('./wordSegments');
    }

    afterEach(() => {
      vi.resetModules();
    });

    it('breaks unspaced text between code points', async () => {
      const fallback = await loadWithoutSegmenter();
      const pieces = (text: string) =>
        fallback.breakUnits(text, 'ja').map(unit => unit.text);
      expect(pieces('製品')).toEqual(['製', '品']);
      // With no grapheme segmenter, the combining mark is its own piece.
      expect(pieces('か\u3099き')).toEqual(['か', '\u3099', 'き']);
      expect(pieces('iPhone用')).toEqual(['iPhone', '用']);
    });
  });
});
