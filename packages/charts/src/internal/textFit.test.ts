// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file textFit.test.ts
 * @input estimateTextWidth and fitText; drawn widths measured in Chrome
 * @output Unit tests for the conservative width estimate and the fit: whole
 *   characters, the ellipsis, the empty result and the estimate erring wide
 *   against drawn text
 * @position Colocated test for textFit.ts
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {estimateTextWidth, fitText} from './textFit';

// Drawn widths at 12px in Google Chrome 159 (SVG getComputedTextLength), with
// Figtree for Latin and the system fallback fonts for CJK, Arabic and emoji.
const DRAWN_12PX: [string, number][] = [
  ['Month', 35],
  ['Revenue (USD)', 82],
  ['Monthly recurring revenue per active customer (USD)', 287.2],
  ['每位活跃客户的月度经常性收入（美元）', 216],
  ['الإيرادات الشهرية المتكررة لكل عميل نشط بالدولار', 250.7],
  ['📈 Revenue 💵 per 👩‍💻 active user 🇺🇸', 200.3],
];

const FLAGS = '🇫🇷🇩🇪🇮🇹🇪🇸🇯🇵';

describe('estimateTextWidth', () => {
  it.each(DRAWN_12PX)('errs wide for %s', (text, drawn) => {
    expect(estimateTextWidth(text, 12)).toBeGreaterThanOrEqual(drawn);
  });

  it('scales with the font size', () => {
    expect(estimateTextWidth('Revenue', 24)).toBeCloseTo(
      2 * estimateTextWidth('Revenue', 12),
    );
  });

  it('counts a flag or a joined emoji as one character', () => {
    expect(estimateTextWidth('🇫🇷', 12)).toBe(estimateTextWidth('📈', 12));
    expect(estimateTextWidth('👩‍💻', 12)).toBe(estimateTextWidth('📈', 12));
  });
});

describe('fitText', () => {
  it('keeps a text that fits whole and unshortened', () => {
    const fitted = fitText('Month', 200, 12);
    expect(fitted).toEqual({
      text: 'Month',
      width: estimateTextWidth('Month', 12),
      isShortened: false,
    });
  });

  it('keeps the most leading characters that fit with the ellipsis', () => {
    const title = 'Monthly recurring revenue (USD)';
    const length = 90;
    const fitted = fitText(title, length, 12)!;
    expect(fitted.isShortened).toBe(true);
    expect(fitted.text.endsWith('\u2026')).toBe(true);
    const kept = fitted.text.slice(0, -1);
    expect(title.startsWith(kept)).toBe(true);
    // The kept characters and the ellipsis fit; one more character does not.
    expect(estimateTextWidth(fitted.text, 12)).toBeLessThanOrEqual(length);
    expect(fitted.width).toBeCloseTo(estimateTextWidth(fitted.text, 12));
    const oneMore = title.slice(0, kept.length + 1) + '\u2026';
    expect(estimateTextWidth(oneMore, 12)).toBeGreaterThan(length);
  });

  it('never splits a flag when it shortens', () => {
    const fitted = fitText(FLAGS, 50, 12)!;
    const segments = Array.from(
      new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(
        fitted.text,
      ),
      part => part.segment,
    );
    expect(segments.at(-1)).toBe('\u2026');
    for (const flag of segments.slice(0, -1)) {
      expect(FLAGS).toContain(flag);
      expect(Array.from(flag)).toHaveLength(2);
    }
  });

  it('returns null when not even one character fits with the ellipsis', () => {
    expect(fitText('Revenue', 20, 12)).toBeNull();
    expect(fitText('Revenue', 0, 12)).toBeNull();
  });

  it('keeps a drawn shortened CJK title inside its length', () => {
    // 每位活跃客户的月度经常性收入（美元） draws 12px per character in Chrome.
    const fitted = fitText('每位活跃客户的月度经常性收入（美元）', 104, 12)!;
    const characters = Array.from(fitted.text.slice(0, -1));
    expect(characters.length * 12).toBeLessThanOrEqual(104);
  });
});

describe('fitText keeps whole user-perceived characters', () => {
  it.each([
    ['a flag', '🇫🇷🇩🇪🇮🇹', 30, '🇫🇷\u2026'],
    ['a joined emoji', '👩‍💻👩‍💻', 29, '👩‍💻\u2026'],
    ['a combining mark', 'e\u0301e\u0301e\u0301', 21, 'e\u0301\u2026'],
  ])('keeps %s whole', (_, text, length, expected) => {
    expect(fitText(text, length, 12)?.text).toBe(expected);
  });
});

describe('fitText without Intl.Segmenter', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  // textFit reads only Intl.Segmenter, so an empty Intl stands in for a
  // runtime without it.
  async function loadWithoutSegmenter() {
    vi.stubGlobal('Intl', {});
    vi.resetModules();
    return import('./textFit');
  }

  it('draws a text that fits whole', async () => {
    const fallback = await loadWithoutSegmenter();
    expect(fallback.fitText('Month', 200, 12)).toEqual({
      text: 'Month',
      width: estimateTextWidth('Month', 12),
      isShortened: false,
    });
  });

  it.each([
    ['flags', '🇫🇷🇩🇪🇮🇹'],
    ['joined emoji', '👩‍💻👩‍💻'],
    ['combining marks', 'e\u0301e\u0301e\u0301'],
  ])('draws no glyph rather than split %s', async (_, text) => {
    const fallback = await loadWithoutSegmenter();
    expect(fallback.fitText(text, 30, 12)).toBeNull();
  });
});
