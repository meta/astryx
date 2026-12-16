// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file wordSegments.test.ts
 * @input Uses vitest and wordSegments; the expected pieces are written out by
 *   hand, and the unspaced cases check that the pieces rebuild the text
 * @output Tests that spaced text breaks only at spaces, hyphens never break,
 *   Chinese, Japanese and Thai text breaks at word boundaries for the locale,
 *   a Latin word inside unspaced text stays whole, and a platform without
 *   word segmentation breaks only unspaced text between characters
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

  it('returns no piece for empty text', () => {
    expect(breakUnits('', 'en')).toEqual([]);
  });

  describe('without word segmentation', () => {
    // A platform without Intl word segmentation; the module's grapheme
    // segmenter was made when it loaded.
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
  });
});
