// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file textDirection.arabicIndicDigits.test.tsx
 * @input Uses vitest and cutTextDirection
 * @output Tests that a cut label that is one number in Arabic-Indic digits
 *   keeps its first digits, and that a cut number with a sign, a space or a
 *   hyphen keeps the direction INV11's known limit gives it
 * @position Testing; validates utils/textDirection.ts
 */

import {describe, it, expect} from 'vitest';
import {cutTextDirection} from './textDirection';

// Arabic (U+0660–U+0669) and the extended forms Persian and Urdu use
// (U+06F0–U+06F9), with the Arabic decimal and thousands separators and the
// date and time separators that keep one number run.
const ONE_NUMBER = [
  '١٢٣٤٥٦٧٨٩٠',
  '۱۲۳۴۵۶۷۸۹۰',
  '۲۰۲۶',
  '١٬٢٣٤٫٥٠',
  '١٢,٣٤٥.٦',
  '٢٠٢٦/١٢/٢٦',
  '١٢:٣٠',
];

describe('a cut label that is one Arabic-Indic number', () => {
  it('cuts at its end on either page, so its first digits stay visible', () => {
    for (const text of ONE_NUMBER) {
      expect(cutTextDirection(text), text).toEqual({dir: 'ltr'});
    }
  });

  it('known limit: a cut number with a sign, a space or a hyphen takes rtl', () => {
    for (const text of [
      '٤٥٪',
      '٪٤٥',
      '٥٠ $',
      '٠١٢-٣٤٥',
      '١٢ ٣٤٥',
      '١٢..٣٤٥',
      '١٢.',
    ]) {
      expect(cutTextDirection(text), text).toEqual({dir: 'rtl'});
    }
    // Intl's Arabic percent carries the Arabic letter mark.
    expect(cutTextDirection('٤٥٪\u061C')).toEqual({dir: 'rtl'});
  });

  it('leaves right-to-left words and mixed labels cut as before', () => {
    expect(cutTextDirection('تقرير شهري')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('الفصل ١٢')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('گزارش ۱۴۰۳')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('رپورٹ ۲۰۲۶')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('דוח 2026')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('Order ١٢٣')).toEqual({});
    expect(cutTextDirection('2026')).toEqual({dir: 'ltr'});
  });
});
