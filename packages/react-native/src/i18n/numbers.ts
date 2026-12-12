// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/i18n/numbers.ts
 * @input A locale (a BCP 47 tag, or a strings catalog carrying one), a number, optional `Intl.NumberFormat` options
 * @output The number as display text, grouped by default ("1,000" in en-US, "1.000" in de-DE, "1 000" with a narrow
 *   no-break space in fr-FR), and a count's plural category
 * @position The library's one path from a number to text. Every count a component draws or speaks (badges, "+N"
 *   overflow, page and position readouts, results, character counters, the native bar and tab badges) goes through
 *   `formatNumber` with the locale the nearest InternationalizationProvider resolves (`useStrings().locale`, en-US
 *   without a provider). Formatters are created once per locale and options. Counts are never formatted with platform
 *   string resources and `%d` (Android's Formatter groups only with the `,` flag, so `%d` draws "1000").
 *   Plural categories come from the engine's `Intl.PluralRules`, else from `@formatjs/intl-pluralrules` when the app
 *   installs it (an optional peer: Hermes in React Native 0.88 has no `Intl.PluralRules` on iOS or Android), else from
 *   a one/other fallback that warns in development for a language it is wrong for (`internal/pluralSelection.ts`).
 */
// Evaluated for its effect: it resolves @formatjs/intl-pluralrules before the app's locale data registers.
import './pluralRules';
import {selectPlural} from './internal/pluralSelection';

/** A BCP 47 tag, or anything carrying one (a `Strings` catalog). */
export type NumberLocale = string | {readonly locale: string};

/** CLDR plural categories (`Intl.PluralRules#select`). */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

function tagOf(locale: NumberLocale): string {
  return typeof locale === 'string' ? locale : locale.locale;
}

/** A stable key for an options object: its own keys sorted, values as text. */
function optionsKey(options: Intl.NumberFormatOptions | undefined): string {
  if (options === undefined) return '';
  const record = options as Record<string, unknown>;
  return Object.keys(record)
    .filter(key => record[key] !== undefined)
    .sort()
    .map(key => `${key}=${String(record[key])}`)
    .join(';');
}

const formatters = new Map<string, Intl.NumberFormat>();

/**
 * The engine's `Intl.NumberFormat` for `locale` and `options`, created once per pair and reused. Grouping is on unless
 * `options.useGrouping` turns it off. Throws as the constructor does (an invalid tag, an option the engine refuses), so
 * a caller with its own fallback for an option (a unit style) can still see the failure.
 */
export function numberFormatter(
  locale: NumberLocale,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const tag = tagOf(locale);
  const key = `${tag}|${optionsKey(options)}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(tag, options);
    formatters.set(key, formatter);
  }
  return formatter;
}

/**
 * A number as display text in `locale` (grouped by default: `formatNumber('en-US', 1000)` is "1,000"). `locale` is a
 * tag or a strings catalog (`formatNumber(strings, count)`). If the engine refuses the tag or the options, the number's
 * plain digits.
 */
export function formatNumber(
  locale: NumberLocale,
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  try {
    return numberFormatter(locale, options).format(value);
  } catch {
    return String(value);
  }
}

/**
 * The cardinal plural category of `count` in `locale`: 'one' for 1 in en, 'few' for 3 in ru, 'other' for every count
 * in ja. The rules are the engine's `Intl.PluralRules` when it supports the locale, else `@formatjs/intl-pluralrules`'s
 * when the app installs it and loads the locale's data, else 'one' for exactly 1 and 'other' otherwise (right for
 * English and languages with the same split; a development build warns once for any other language).
 */
export function pluralCategory(
  locale: NumberLocale,
  count: number,
): PluralCategory {
  return selectPlural(tagOf(locale), count).category;
}
