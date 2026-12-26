// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file textDirection.arabicIndicDigits.test.tsx
 * @input Uses vitest, Testing Library, cutTextDirection, textDirectionProps
 *   and Button
 * @output Tests that a cut label that is one number in Arabic-Indic digits
 *   keeps its first digits, while uncut text and signed numbers keep the
 *   direction they had
 * @position Testing; validates utils/textDirection.ts
 */

import {describe, it, expect} from 'vitest';
import {render, screen} from '@testing-library/react';
import {cutTextDirection, textDirectionProps} from './textDirection';
import {Button} from '../Button/Button';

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

  it('keeps the direction it had when it has a sign, a space or a hyphen', () => {
    // The sign keeps its right-to-left place; split groups read right to left.
    for (const text of ['٤٥٪', '٪٤٥', '٥٠ $', '٠١٢-٣٤٥', '١٢ ٣٤٥']) {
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

  it('does not change uncut text, so a sign keeps its place on a right-to-left page', () => {
    for (const text of [...ONE_NUMBER, '٤٥٪', '٥٠ $']) {
      expect(textDirectionProps(text), text).toEqual({});
    }
  });

  it("gives a Button's cut label left-to-right direction", () => {
    render(<Button label="١٢٣٤٥٦٧٨٩٠١٢٣٤٥" />);
    const label = screen
      .getByRole('button', {name: '١٢٣٤٥٦٧٨٩٠١٢٣٤٥'})
      .querySelector('[dir]');
    expect(label).toHaveAttribute('dir', 'ltr');
  });
});
