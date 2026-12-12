// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's number helper (src/i18n/numbers.ts): grouped digits per locale, memoized formatters and plural
 * categories, under Node's full Intl and under Hermes's (no PluralRules: @formatjs/intl-pluralrules, the optional
 * peer, with the locale data loaded, else the one/other fallback).
 */
import {describeWithHermesIntl} from '../../test/hermesIntl';
import {englishRelative, formatRelativeTime} from './intlSupport';
import {formatNumber, numberFormatter, pluralCategory} from './numbers';
import {EN_US_STRINGS, formatCountMessage} from './strings';

describe('formatNumber', () => {
  it('groups by default for the locale', () => {
    expect(formatNumber('en-US', 1000)).toBe('1,000');
    expect(formatNumber('en-US', 1234567.5)).toBe('1,234,567.5');
    expect(formatNumber('de-DE', 1000)).toBe('1.000');
    // French groups with a narrow no-break space (U+202F).
    expect(formatNumber('fr-FR', 1000)).toBe('1\u202f000');
    expect(formatNumber('en-US', 999)).toBe('999');
  });

  it('takes a strings catalog, options, and falls back to plain digits for a tag the engine refuses', () => {
    expect(formatNumber(EN_US_STRINGS, 25000)).toBe('25,000');
    expect(formatNumber({locale: 'de-DE'}, 0.5, {style: 'percent'})).toBe(
      '50\u00a0%',
    );
    expect(formatNumber('en-US', 1000, {useGrouping: false})).toBe('1000');
    expect(formatNumber('not a tag!', 1000)).toBe('1000');
  });

  it("formats in the locale's own digits", () => {
    expect(formatNumber('ar-EG', 1000)).not.toBe('1000');
    expect(formatNumber('ar-EG', 1000)).not.toBe('1,000');
  });
});

describe('numberFormatter', () => {
  it("creates one formatter per locale and options, whatever the options' key order", () => {
    const a = numberFormatter('en-US', {
      maximumFractionDigits: 1,
      style: 'percent',
    });
    expect(
      numberFormatter('en-US', {style: 'percent', maximumFractionDigits: 1}),
    ).toBe(a);
    expect(
      numberFormatter(
        {locale: 'en-US'},
        {style: 'percent', maximumFractionDigits: 1},
      ),
    ).toBe(a);
    expect(numberFormatter('en-US', {style: 'percent'})).not.toBe(a);
    expect(
      numberFormatter('de-DE', {style: 'percent', maximumFractionDigits: 1}),
    ).not.toBe(a);
    expect(numberFormatter('en-US')).toBe(numberFormatter('en-US', {}));
  });

  it('throws as the constructor does, so a caller can keep its own fallback', () => {
    expect(() => numberFormatter('not a tag!')).toThrow(RangeError);
  });
});

describe('pluralCategory (Intl.PluralRules)', () => {
  it.each([
    [
      'en',
      [
        [0, 'other'],
        [1, 'one'],
        [2, 'other'],
        [1000, 'other'],
      ],
    ],
    [
      'ar',
      [
        [0, 'zero'],
        [1, 'one'],
        [2, 'two'],
        [3, 'few'],
        [11, 'many'],
        [100, 'other'],
      ],
    ],
    [
      'ru',
      [
        [1, 'one'],
        [2, 'few'],
        [5, 'many'],
        [11, 'many'],
        [21, 'one'],
        [22, 'few'],
      ],
    ],
    [
      'ja',
      [
        [0, 'other'],
        [1, 'other'],
        [2, 'other'],
      ],
    ],
  ] as const)('%s', (locale, cases) => {
    for (const [count, category] of cases)
      expect([count, pluralCategory(locale, count)]).toEqual([count, category]);
  });

  it("reads a strings catalog's locale; a tag the engine refuses gets the one/other split", () => {
    expect(pluralCategory({locale: 'ru-RU'}, 21)).toBe('one');
    expect(pluralCategory('not a tag!', 1)).toBe('one');
    expect(pluralCategory('not a tag!', 21)).toBe('other');
  });
});

describe('formatCountMessage', () => {
  it('fills a count template with the grouped count and the plural-one template for one', () => {
    expect(
      formatCountMessage(
        EN_US_STRINGS,
        EN_US_STRINGS.resultCount,
        1000,
        EN_US_STRINGS.resultCountOne,
      ),
    ).toBe('1,000 results');
    expect(
      formatCountMessage(
        EN_US_STRINGS,
        EN_US_STRINGS.resultCount,
        1,
        EN_US_STRINGS.resultCountOne,
      ),
    ).toBe('1 result');
    expect(
      formatCountMessage({locale: 'ru'}, '{count} other', 21, '{count} one'),
    ).toBe('21 one');
  });
});

describe('English relative words without Intl.RelativeTimeFormat', () => {
  it('group the count as Intl writes it for en', () => {
    expect(englishRelative(-1000, 'day', 'long')).toBe('1,000 days ago');
    expect(englishRelative(1200, 'hour', 'narrow')).toBe('in 1,200h');
  });
});

describeWithHermesIntl('the number helper', () => {
  it('still groups (Hermes has NumberFormat)', () => {
    expect(formatNumber('en-US', 1000)).toBe('1,000');
    expect(formatNumber('de-DE', 1000)).toBe('1.000');
  });

  it('plural categories come from @formatjs/intl-pluralrules for a locale whose data is loaded, else the one/other fallback', () => {
    // The app's locale data registers through the global Intl.PluralRules (formatjs's polyfill on such an engine).
    const {PluralRules} = require('@formatjs/intl-pluralrules') as {
      PluralRules: unknown;
    };
    Object.defineProperty(Intl, 'PluralRules', {
      value: PluralRules,
      configurable: true,
      writable: true,
    });
    jest.isolateModules(() => {
      require('@formatjs/intl-pluralrules/locale-data/ru.js');
    });
    delete (Intl as {PluralRules?: unknown}).PluralRules;
    expect(pluralCategory('en', 1)).toBe('one');
    expect(pluralCategory('en', 2)).toBe('other');
    expect(pluralCategory('ru', 21)).toBe('one');
    expect(pluralCategory('ru', 22)).toBe('few');
    expect(pluralCategory('ru-RU', 5)).toBe('many');
    // No `ar` data loaded: the fallback (with its one development warning). The app shell's pre-entry loads declared ones.
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(pluralCategory('ar', 0)).toBe('other');
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
    expect(
      formatCountMessage(
        EN_US_STRINGS,
        EN_US_STRINGS.resultCount,
        1,
        EN_US_STRINGS.resultCountOne,
      ),
    ).toBe('1 result');
    expect(
      formatCountMessage({locale: 'ru'}, '{count} other', 21, '{count} one'),
    ).toBe('21 one');
  });

  it('relative words for English group the count', () => {
    expect(formatRelativeTime('en-US', -1000, 'day')).toBe('1,000 days ago');
  });
});
