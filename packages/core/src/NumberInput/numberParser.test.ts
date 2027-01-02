// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect} from 'vitest';
import {
  formatEditableNumber,
  formatPercent,
  getLocaleNumberSymbols,
  MINUS_SIGNS,
  parseLocaleNumber,
} from './numberParser';
import {createNumberGrouping} from './numberGrouping';

const {
  deleteDigitAcrossGroupSeparator,
  formatGroupedEditableNumber,
  groupEditableDraft,
  typedGroupIndexes,
} = createNumberGrouping({
  formatEditableNumber,
  getLocaleNumberSymbols,
  MINUS_SIGNS,
});

const NBSP = '\u00A0';
const NARROW_NBSP = '\u202F';
const APOSTROPHE = '\u2019';
const MIDDLE_DOT = '\u00B7';

/**
 * The contract, enumerated. A row is `[input, locale, expected]`, and `null`
 * means the field stays visibly invalid rather than committing a guess.
 */
const CORPUS: [string, string, number | null][] = [
  // Grouped — the case this exists for, and it holds in every locale because
  // a repeated separator with three digits after it cannot be a decimal point.
  ['1,234,234,234', 'en-US', 1234234234],
  ['1,234,234,234', 'de-DE', 1234234234],
  ['1,234,234,234', 'fr-FR', 1234234234],
  ['1,234,234,234', 'ar-SA', 1234234234],
  ['1.234.234.234', 'de-DE', 1234234234],
  ['1.234.234.234', 'en-US', 1234234234],
  [`1${NARROW_NBSP}234${NARROW_NBSP}234${NARROW_NBSP}234`, 'fr-FR', 1234234234],
  [`1${NBSP}234${NBSP}234`, 'fr-FR', 1234234],
  [`1${NBSP}234`, 'en-US', 1234],
  [`1${APOSTROPHE}234${APOSTROPHE}234`, 'de-CH', 1234234],
  ["1'234'234", 'de-CH', 1234234],
  ['1,234', 'en-US', 1234],
  ['1,234', 'de-DE', 1.234],

  // Indian lakh grouping, derived from the locale's own group sizes.
  ['12,34,567', 'en-IN', 1234567],
  ['12,34,567', 'en-US', null],

  // Ragged grouping is a typo, not a number: the last group is not three.
  ['1,23,4', 'en-US', null],
  ['1,2345', 'en-US', null],
  ['12 34', 'en-US', null],

  // One separator, one meaning per locale, and no meaning across them.
  ['1,5', 'de-DE', 1.5],
  ['1,5', 'en-US', null],
  ['1.5', 'en-US', 1.5],

  // The machine decimal point reads everywhere: a full stop the locale cannot
  // read as grouping has one meaning left, and refusing it lost a number the
  // person had typed. Where grouping IS well formed the locale still wins.
  ['1.5', 'de-DE', 1.5],
  ['1.5', 'fr-FR', 1.5],
  ['1234.56', 'de-DE', 1234.56],
  ['-3.25', 'fr-FR', -3.25],
  ['0.5', 'de-DE', 0.5],
  ['1.5e3', 'de-DE', 1500],
  ['1.234', 'de-DE', 1234],
  ['1.2345', 'de-DE', 1.2345],
  // The same text in the other comma-decimal locale: fr-FR groups with a
  // space, so a full stop has no grouping reading there and stays the point.
  ['1.234', 'fr-FR', 1.234],

  // Decimals and signs.
  ['1,234.56', 'en-US', 1234.56],
  ['1.234,56', 'de-DE', 1234.56],
  ['1,234.56', 'de-DE', null],
  ['-1,234.56', 'en-US', -1234.56],
  ['+7', 'en-US', 7],
  ['-7', 'en-US', -7],
  ['7-', 'ar-SA', -7],
  ['.5', 'en-US', 0.5],
  ['5.', 'en-US', 5],
  ['-', 'en-US', null],
  ['', 'en-US', null],
  ['   ', 'en-US', null],

  // Spreadsheet cells arrive with their whitespace attached.
  ['  42  ', 'en-US', 42],
  ['\t1,234\n', 'en-US', 1234],
  ['1,234\n5,678', 'en-US', null],

  // Digit scripts, derived from \p{Nd} rather than enumerated.
  ['١٢٣', 'ar-SA', 123],
  ['۱۲۳', 'fa-IR', 123],
  ['१२३', 'hi-IN', 123],
  ['１２３', 'ja-JP', 123],
  ['١,٢٣٤', 'en-US', 1234],
  ['٣٫٥', 'ar-SA', 3.5],

  // A raised or enclosed digit is not a decimal digit: an exponent or footnote
  // mark read as one more digit is a different number.
  ['10²', 'en-US', null],
  ['1234¹', 'en-US', null],
  ['5₂', 'en-US', null],
  ['⑽', 'en-US', null],

  // Currency decorates the number without changing its magnitude, so the
  // symbol is dropped and the separators still decide. A number written for
  // another locale still refuses.
  ['$1,234.56', 'en-US', 1234.56],
  ['£1,234', 'en-US', 1234],
  ['1.234,56 €', 'de-DE', 1234.56],
  ['1.234,56 €', 'en-US', null],
  ['-$1,234', 'en-US', -1234],

  // A unit suffix is not dropped: `B` and `k` carry magnitude, so guessing
  // which trailing letters are inert is how a wrong number gets committed.
  ['1,234 GB', 'en-US', null],
  ['72°F', 'en-US', null],
  ['1,234 kg', 'en-US', null],

  // Accounting negatives.
  ['(1,234)', 'en-US', -1234],
  ['($1,234.50)', 'en-US', -1234.5],
  ['(1,234', 'en-US', null],
  // The parens already carry the sign; a second one reads two ways.
  ['(-1,234)', 'en-US', null],
  ['(+1,234)', 'en-US', null],

  // Typographic minus signs.
  ['\u22121234', 'en-US', -1234],
  ['\u20131234', 'en-US', -1234],

  // Exponents, including the shape a spreadsheet exports.
  ['1.23E+09', 'en-US', 1230000000],
  ['1.23e9', 'en-US', 1230000000],
  ['1.5e-3', 'en-US', 0.0015],
  ['1e', 'en-US', null],

  // Invisible characters Excel and Sheets attach.
  ['\uFEFF1,234', 'en-US', 1234],
  ['1,234\u200B', 'en-US', 1234],
  ['\u200E1,234', 'en-US', 1234],

  // Junk.
  ['NaN', 'en-US', null],
  ['Infinity', 'en-US', null],
  ['abc', 'en-US', null],
  ['12abc', 'en-US', null],
  ['1/2', 'en-US', null],
  ['1 234 (approx)', 'en-US', null],
  ['--5', 'en-US', null],
  ['1..234', 'en-US', null],

  // Only a character some locale writes between digits is a separator. None of
  // these are numbers, and the last two were refused before only because their
  // final group is the wrong length — luck, not a rule.
  ['123-456-789', 'en-US', null],
  ['1-800-555', 'en-US', null],
  ['555-123-456', 'en-US', null],
  ['1_234_567', 'en-US', null],
  ['1/234/567', 'en-US', null],
  ['1:234:567', 'en-US', null],
  ['1*234*567', 'en-US', null],
  ['800-555-1212', 'en-US', null],
  ['2024-01-15', 'en-US', null],

  // U+00B7 was in the alphabet as the Catalan middle dot. Catalan groups with
  // a full stop, and no locale ICU resolves writes it between digits at all.
  [`1${MIDDLE_DOT}234${MIDDLE_DOT}567`, 'en-US', null],
  [`1${MIDDLE_DOT}234${MIDDLE_DOT}567`, 'ca-ES', null],

  // The field has no percent semantics, so a percent sign is not dropped:
  // committing 45 for `45%` is off by a factor of a hundred.
  ['45%', 'en-US', null],
  ['0.5%', 'en-US', null],
  ['45 %', 'fr-FR', null],
];

describe('parseLocaleNumber', () => {
  it.each(CORPUS)('parses %j in %s', (input, locale, expected) => {
    expect(parseLocaleNumber(input, locale)).toBe(expected);
  });

  it('reads back the grouping every locale writes', () => {
    for (const locale of [
      'en-US',
      'de-DE',
      'fr-FR',
      'de-CH',
      'en-IN',
      'ar-SA',
    ]) {
      const text = new Intl.NumberFormat(locale).format(1234234234);
      expect(parseLocaleNumber(text, locale)).toBe(1234234234);
    }
  });
});

describe('formatEditableNumber', () => {
  it.each([
    [1.5, 'en-US', '1.5'],
    [1.5, 'de-DE', '1,5'],
    [-1234.56, 'fr-FR', '-1234,56'],
    // Only the decimal separator is localized. The digits stay as `String`
    // writes them, which is what the field shows at rest when no `formatValue`
    // is given, so localizing them here would flip the script on focus.
    [3.5, 'ar-SA', '3٫5'],
    // No grouping: the text has to be editable, and a separator the person did
    // not type is one they have to delete.
    [1234234234, 'de-DE', '1234234234'],
    [42, 'de-DE', '42'],
    // What `String` writes for the extremes stays untouched but for the point.
    [1e21, 'de-DE', '1e+21'],
    [1.5e-7, 'de-DE', '1,5e-7'],
  ])('shows %j in %s as %j', (value, locale, expected) => {
    expect(formatEditableNumber(value, locale)).toBe(expected);
  });

  it('round trips through the parser in every locale', () => {
    for (const locale of [
      'en-US',
      'de-DE',
      'fr-FR',
      'de-CH',
      'en-IN',
      'ar-SA',
      'ja-JP',
      'hi-IN',
    ]) {
      for (const value of [
        0, 1, -1, 0.1, 1.5, -0.5, 1234.56, -1234567.125, 123456789,
        3.141592653589793, 1e21, 1.5e-7, -9007199254740991,
      ]) {
        expect(
          parseLocaleNumber(formatEditableNumber(value, locale), locale),
        ).toBe(value);
      }
    }
  });
});

describe('formatPercent', () => {
  it('writes a whole percentage as the locale does', () => {
    expect(formatPercent(0, 'en')).toBe('0%');
    expect(formatPercent(45, 'en')).toBe('45%');
    expect(formatPercent(100, 'en')).toBe('100%');
    expect(formatPercent(45, 'tr')).toBe('%45');
    expect(formatPercent(45, 'de')).toBe('45\u00A0%');
  });
});

describe('formatGroupedEditableNumber', () => {
  it.each([
    [1500000, 'en-US', '1,500,000'],
    [1500000, 'vi-VN', '1.500.000'],
    [1234567, 'en-IN', '12,34,567'],
    [42, 'en-US', '42'],
    [-1500000, 'en-US', '-1,500,000'],
    [1500.5, 'en-US', '1,500.5'],
    [1500.5, 'de-DE', '1.500,5'],
    [1500, 'es-ES', '1500'],
    [15000, 'es-ES', '15.000'],
    [1500, 'pl-PL', '1500'],
    [15000, 'pt-PT', '15 000'],
  ])('shows %j in %s as %j', (value, locale, expected) => {
    expect(formatGroupedEditableNumber(value, locale)).toBe(expected);
  });

  it('round trips grouped integers through the parser', () => {
    for (const locale of ['en-US', 'vi-VN', 'de-DE', 'en-IN']) {
      for (const value of [0, 42, 1500, 1500000, 123456789, -1500000]) {
        expect(
          parseLocaleNumber(formatGroupedEditableNumber(value, locale), locale),
        ).toBe(value);
      }
    }
  });

  it('leaves scientific notation ungrouped', () => {
    expect(formatGroupedEditableNumber(1e21, 'en-US')).toBe('1e+21');
    expect(formatGroupedEditableNumber(1.5e-7, 'de-DE')).toBe('1,5e-7');
  });
});

describe('groupEditableDraft', () => {
  it('leaves four-digit integers ungrouped where the locale does', () => {
    expect(groupEditableDraft('15000', 5, 'es-ES', '1500')).toEqual({
      text: '15.000',
      caret: 6,
    });
    expect(groupEditableDraft('15.00', 5, 'es-ES', '15.000')).toEqual({
      text: '1500',
      caret: 4,
    });
  });

  it('regroups digits and keeps the caret before the same digits', () => {
    expect(groupEditableDraft('15600000', 3, 'en-US')).toEqual({
      text: '15,600,000',
      caret: 4,
    });
    expect(groupEditableDraft('1,5600,000', 4, 'en-US')).toEqual({
      text: '15,600,000',
      caret: 4,
    });
    expect(groupEditableDraft('15600000', 3, 'vi-VN')).toEqual({
      text: '15.600.000',
      caret: 4,
    });
  });

  it('leaves a sign, a decimal mark, or a letter where it was typed', () => {
    expect(groupEditableDraft('-1500000', 8, 'en-US')).toEqual({
      text: '-1,500,000',
      caret: 10,
    });
    expect(groupEditableDraft('1500.5', 6, 'en-US')).toEqual({
      text: '1,500.5',
      caret: 7,
    });
    expect(groupEditableDraft('1500000a', 8, 'en-US')).toEqual({
      text: '1,500,000a',
      caret: 10,
    });
  });

  it('leaves a group character that is not in a valid grouping position', () => {
    for (const locale of ['vi-VN', 'de-DE']) {
      const draft = groupEditableDraft('1.5', 3, locale);
      expect(draft).toEqual({text: '1.5', caret: 3});
      expect(parseLocaleNumber(draft.text, locale)).toBe(1.5);

      const pi = groupEditableDraft('3.14159', 7, locale);
      expect(pi.text).toBe('3.14159');
      expect(pi.text).not.toBe('314159');
      expect(pi.caret).toBe(7);
      expect(parseLocaleNumber(pi.text, locale)).toBe(3.14159);
    }

    const malformed = groupEditableDraft('1,23', 4, 'en-US');
    expect(malformed).toEqual({text: '1,23', caret: 4});
    expect(parseLocaleNumber(malformed.text, 'en-US')).toBeNull();
  });

  it('regroups an edit in the last digit group of a field-grouped draft', () => {
    expect(groupEditableDraft('1,5000', 6, 'en-US', '1,500')).toEqual({
      text: '15,000',
      caret: 6,
    });
    expect(groupEditableDraft('1.5000', 6, 'vi-VN', '1.500')).toEqual({
      text: '15.000',
      caret: 6,
    });
    expect(groupEditableDraft('1,500,00', 8, 'en-US', '1,500,000')).toEqual({
      text: '150,000',
      caret: 7,
    });
    expect(groupEditableDraft('1,500,00', 7, 'en-US', '1,500,000')).toEqual({
      text: '150,000',
      caret: 6,
    });
  });

  it('leaves a typed separator alone even with a previous draft', () => {
    expect(groupEditableDraft('1.5', 3, 'vi-VN', '1')).toEqual({
      text: '1.5',
      caret: 3,
    });
    expect(groupEditableDraft('1.55', 4, 'vi-VN', '1.5')).toEqual({
      text: '1.55',
      caret: 4,
    });
    expect(groupEditableDraft('1,23', 4, 'en-US', '1,2')).toEqual({
      text: '1,23',
      caret: 4,
    });
    expect(groupEditableDraft('1,23', 4, 'en-US', '')).toEqual({
      text: '1,23',
      caret: 4,
    });
  });

  it('leaves a draft that holds a typed group character as typed', () => {
    expect(groupEditableDraft('1,2345', 6, 'en-US', '1,234', [1])).toEqual({
      text: '1,2345',
      caret: 6,
    });
    expect(groupEditableDraft('31.415', 6, 'de-DE', '3.141', [1])).toEqual({
      text: '31.415',
      caret: 6,
    });
    expect(groupEditableDraft('3.1415', 6, 'de-DE', '3.141', [1])).toEqual({
      text: '3.1415',
      caret: 6,
    });
    // Without typed indexes, `1,234` reads as the field's own grouping.
    expect(groupEditableDraft('1,2345', 6, 'en-US', '1,234')).toEqual({
      text: '12,345',
      caret: 6,
    });
  });

  it('regroups a well-formed ungrouped integer', () => {
    expect(groupEditableDraft('1234567', 7, 'en-US')).toEqual({
      text: '1,234,567',
      caret: 9,
    });
    expect(groupEditableDraft('1234567', 7, 'vi-VN')).toEqual({
      text: '1.234.567',
      caret: 9,
    });
  });
});

describe('typedGroupIndexes', () => {
  it('adds a group character an edit inserts', () => {
    expect(typedGroupIndexes('1,', 'en-US', '1')).toEqual([1]);
    expect(typedGroupIndexes('3.', 'de-DE', '3')).toEqual([1]);
  });

  it('carries typed indexes across edits around them', () => {
    expect(typedGroupIndexes('1,234', 'en-US', '1,23', [1])).toEqual([1]);
    expect(typedGroupIndexes('3.141', 'de-DE', '3.14', [1])).toEqual([1]);
    expect(typedGroupIndexes('91,234', 'en-US', '1,234', [1])).toEqual([2]);
  });

  it('drops a typed group character the edit deleted', () => {
    expect(typedGroupIndexes('12345', 'en-US', '1,2345', [1])).toEqual([]);
    // The field's own separator in `1.500` stays the field's.
    expect(typedGroupIndexes('1.500', 'de-DE', '1.500.', [5])).toEqual([]);
    expect(typedGroupIndexes('1,234', 'en-US', '1,234,', [5])).toEqual([]);
  });

  it('stays empty for digits typed into the field grouping', () => {
    expect(typedGroupIndexes('1,2345', 'en-US', '1,234')).toEqual([]);
    expect(typedGroupIndexes('1234', 'en-US')).toEqual([]);
  });
});

describe('deleteDigitAcrossGroupSeparator', () => {
  it('deletes the digit before a separator on Backspace', () => {
    expect(
      deleteDigitAcrossGroupSeparator('1,500,000', 2, 'Backspace', 'en-US'),
    ).toEqual({text: '500,000', caret: 0});
    expect(
      deleteDigitAcrossGroupSeparator('1.500.000', 2, 'Backspace', 'vi-VN'),
    ).toEqual({text: '500.000', caret: 0});
  });

  it('deletes the digit after a separator on Delete', () => {
    expect(
      deleteDigitAcrossGroupSeparator('1,500,000', 1, 'Delete', 'en-US'),
    ).toEqual({text: '100,000', caret: 1});
    expect(
      deleteDigitAcrossGroupSeparator('1.500.000', 1, 'Delete', 'vi-VN'),
    ).toEqual({text: '100.000', caret: 1});
  });

  it('regroups after Delete across a separator into the last group', () => {
    expect(
      deleteDigitAcrossGroupSeparator('1,500,000', 5, 'Delete', 'en-US'),
    ).toEqual({text: '150,000', caret: 5});
  });

  it('returns null when the key would not hit a separator', () => {
    expect(
      deleteDigitAcrossGroupSeparator('1,500,000', 3, 'Backspace', 'en-US'),
    ).toBeNull();
    expect(
      deleteDigitAcrossGroupSeparator('1,500,000', 3, 'Delete', 'en-US'),
    ).toBeNull();
  });

  it('leaves a typed decimal or malformed group to the browser', () => {
    expect(
      deleteDigitAcrossGroupSeparator('1.5', 2, 'Backspace', 'vi-VN'),
    ).toBeNull();
    expect(
      deleteDigitAcrossGroupSeparator('1.', 2, 'Backspace', 'vi-VN'),
    ).toBeNull();
    expect(
      deleteDigitAcrossGroupSeparator('3.14', 1, 'Delete', 'de-DE'),
    ).toBeNull();
    expect(
      deleteDigitAcrossGroupSeparator('1,23', 2, 'Backspace', 'en-US'),
    ).toBeNull();
  });

  it('still deletes across the field grouping in de-DE', () => {
    expect(
      deleteDigitAcrossGroupSeparator('1.500', 2, 'Backspace', 'de-DE'),
    ).toEqual({text: '500', caret: 0});
  });
});
