// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file textDirection.arabicIndicDigits.test.tsx
 * @input Uses vitest, Testing Library, hasStrongRightToLeft,
 *   cutTextDirection, textDirectionProps and Button
 * @output Tests that a number in Arabic-Indic digits counts as no
 *   right-to-left letter, so a cut label keeps the number's first digits
 * @position Testing; validates i18n/firstStrongDirection.ts and
 *   utils/textDirection.ts
 */

import {describe, it, expect} from 'vitest';
import {render, screen} from '@testing-library/react';
import {hasStrongRightToLeft} from '../i18n/firstStrongDirection';
import {cutTextDirection, textDirectionProps} from './textDirection';
import {Button} from '../Button/Button';

// Arabic (U+0660–U+0669) and the Persian and Urdu extended forms
// (U+06F0–U+06F9). Persian and Urdu share one digit block.
const ARABIC_NUMBER = '١٢٣٤٥٦٧٨٩٠';
const PERSIAN_NUMBER = '۱۲۳۴۵۶۷۸۹۰';
const URDU_NUMBER = '۲۰۲۶';
// Arabic thousands and decimal separators, and the Arabic per-cent sign.
const ARABIC_AMOUNT = '١٬٢٣٤٫٥٠';
const ARABIC_PERCENT = '٤٥٪';

describe('a number in Arabic-Indic digits', () => {
  it('holds no strong right-to-left character', () => {
    for (const text of [
      ARABIC_NUMBER,
      PERSIAN_NUMBER,
      URDU_NUMBER,
      ARABIC_AMOUNT,
      ARABIC_PERCENT,
    ]) {
      expect(hasStrongRightToLeft(text), text).toBe(false);
    }
  });

  it('still counts a right-to-left letter or mark beside the digits', () => {
    expect(hasStrongRightToLeft('الفصل ١٢')).toBe(true);
    expect(hasStrongRightToLeft('صفحه ۱۲')).toBe(true);
    expect(hasStrongRightToLeft('صفحہ ۱۲')).toBe(true);
    expect(hasStrongRightToLeft('פרק 12')).toBe(true);
    // The Arabic letter mark that Intl puts beside a signed Arabic number.
    expect(hasStrongRightToLeft('\u061C-١٢')).toBe(true);
  });

  it('cuts at its end on either page, so its first digits stay visible', () => {
    for (const text of [
      ARABIC_NUMBER,
      PERSIAN_NUMBER,
      URDU_NUMBER,
      ARABIC_AMOUNT,
      ARABIC_PERCENT,
    ]) {
      expect(cutTextDirection(text), text).toEqual({dir: 'ltr'});
    }
    expect(cutTextDirection(`Order ${ARABIC_NUMBER}`)).toEqual({dir: 'ltr'});
  });

  it('leaves a right-to-left word, with or without digits, cut as before', () => {
    expect(cutTextDirection('تقرير شهري')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('الفصل ١٢')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('گزارش ۱۴۰۳')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('رپورٹ ۲۰۲۶')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('דוח 2026')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('Invoice فاتورة ١٢')).toEqual({});
  });

  it('lays out left to right as plain text, as a number in European digits does', () => {
    expect(textDirectionProps(ARABIC_NUMBER)).toEqual({dir: 'ltr'});
    expect(textDirectionProps('2026')).toEqual({dir: 'ltr'});
    expect(textDirectionProps('الفصل ١٢')).toEqual({});
  });

  it("gives a Button's cut label left-to-right direction", () => {
    render(<Button label={ARABIC_NUMBER} />);
    const label = screen
      .getByRole('button', {name: ARABIC_NUMBER})
      .querySelector('[dir]');
    expect(label).toHaveAttribute('dir', 'ltr');
  });
});
