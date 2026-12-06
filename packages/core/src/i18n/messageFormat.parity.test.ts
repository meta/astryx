// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file messageFormat.parity.test.ts
 * @input Every message of the 31 shipped locale catalogs, sample values for
 *   its arguments, and intl-messageformat and its parser (development
 *   dependencies only)
 * @output Proof that messageFormat.ts formats every shipped message, and a
 *   corpus of MessageFormat 1 the catalogs do not use, as intl-messageformat
 *   does
 * @position Parity test for /packages/core/src/i18n/messageFormat.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  parse,
  TYPE,
  type MessageFormatElement,
} from '@formatjs/icu-messageformat-parser';
import IntlMessageFormat from 'intl-messageformat';
import {describe, expect, it} from 'vitest';
import {formatMessage} from './messageFormat';

const LOCALES_DIR = path.join(import.meta.dirname, '../../locales');
const NUMBERS = [0, 1, 2, 3, 5, 11, 21, 101, 1000.5, 1234567];
const DATE = new Date(Date.UTC(2026, 0, 15, 13, 5));

type Kind = 'string' | 'number' | 'date' | {select: string[]};

/** The arguments a message reads, with the kind of value each takes. */
function argumentsOf(
  elements: MessageFormatElement[],
  kinds = new Map<string, Kind>(),
): Map<string, Kind> {
  for (const element of elements) {
    if (element.type === TYPE.argument) {
      kinds.set(element.value, kinds.get(element.value) ?? 'string');
    } else if (element.type === TYPE.number) {
      kinds.set(element.value, 'number');
    } else if (element.type === TYPE.date || element.type === TYPE.time) {
      kinds.set(element.value, 'date');
    } else if (element.type === TYPE.plural) {
      kinds.set(element.value, 'number');
      for (const option of Object.values(element.options)) {
        argumentsOf(option.value, kinds);
      }
    } else if (element.type === TYPE.select) {
      kinds.set(element.value, {select: Object.keys(element.options)});
      for (const option of Object.values(element.options)) {
        argumentsOf(option.value, kinds);
      }
    }
  }
  return kinds;
}

function sampleValues(kinds: Map<string, Kind>): Record<string, unknown>[] {
  if (kinds.size === 0) {
    return [{}];
  }
  return NUMBERS.map((number, index) => {
    const values: Record<string, unknown> = {};
    for (const [name, kind] of kinds) {
      if (kind === 'number') {
        values[name] = number;
      } else if (kind === 'date') {
        values[name] = DATE;
      } else if (typeof kind === 'object') {
        values[name] = kind.select[index % kind.select.length];
      } else {
        values[name] = `V${name}`;
      }
    }
    return values;
  });
}

describe('messageFormat parity with intl-messageformat', () => {
  const files = fs
    .readdirSync(LOCALES_DIR)
    .filter(file => file.endsWith('.json'));

  it.each(files)('formats every message of %s the same', file => {
    const locale = file.replace(/\.json$/, '');
    const catalog = JSON.parse(
      fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8'),
    ) as Record<string, string | {defaultMessage?: string}>;
    const mismatches: string[] = [];
    for (const [key, entry] of Object.entries(catalog)) {
      const message = typeof entry === 'string' ? entry : entry.defaultMessage;
      if (message === undefined) {
        continue;
      }
      for (const values of sampleValues(argumentsOf(parse(message)))) {
        const expected = new IntlMessageFormat(message, locale).format(values);
        const actual = formatMessage(message, values, locale);
        if (actual !== expected) {
          mismatches.push(
            `${key} ${JSON.stringify(values)}: ${actual} ≠ ${String(expected)}`,
          );
        }
      }
    }
    expect(mismatches).toEqual([]);
  });
});

// MessageFormat 1 that the shipped catalogs do not use but an app's messages
// may. For each one both formatters give the same text, or both throw; a
// throw compares as `throws`, since only the wording differs.
const DAY = new Date(Date.UTC(2026, 0, 15, 13, 5, 9));
const EDGE_MESSAGES: [string, Record<string, unknown>, string?][] = [
  ['{n, number, ::unit/meter}', {n: 3}],
  ['{n, number, ::measure-unit/speed-kilometer-per-hour}', {n: 3}],
  ['{n, number, ::currency/EUR unit-width-full-name}', {n: 3}],
  ['{n, number, ::percent scale/100}', {n: 0.25}],
  ['{n, number, ::percent .0}', {n: 0.123}],
  ['{n, number, ::compact-short}', {n: 12345}],
  ['{n, number, ::sign-always}', {n: 5}],
  ['{n, number, ::integer}', {n: 2.6}],
  ['{n, number, integer}', {n: 2.5}],
  ['{n, number, currency}', {n: 3}],
  ['{n, plural, offset: 1 one {#} other {# x}}', {n: 3}],
  ['{n, plural, offset:1 =0 {a} other {# b}}', {n: 3}],
  ['{n, plural, =-1 {neg} other {o}}', {n: -1}],
  ['{n, plural, =1.5 {a} other {c}}', {n: 1.5}],
  ['{n, plural, one {a} one {b} other {c}}', {n: 1}],
  ['{n, select, offset:1 {a} other {b}}', {n: 'x'}],
  ['{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}', {n: 22}],
  ['{n, selectordinal, =3 {exactly three} one {#st} other {#th}}', {n: 3}],
  [
    '{n, selectordinal, offset:1 one {#st} two {#nd} few {#rd} other {#th}}',
    {n: 3},
  ],
  ['a } b {n}', {n: 1}],
  ["It''s '{'x'}'", {}],
  ['<b>bold {n}</b>', {n: 1, b: (chunks: string[]) => `[${chunks.join('')}]`}],
  ['<b>bold</b>', {}],
  ['<b/>', {}],
  ['{x}', {x: null}],
  ['{x}', {x: false}],
  ['{d, date}', {d: DAY}],
  ['{d, date, short}', {d: DAY}, 'de-DE'],
  ['{d, date, full}', {d: DAY}],
  ['{d, time}', {d: DAY}],
  ['{d, time, full}', {d: DAY}],
  ['{d, time, medium}', {d: DAY}],
  ['{d, date, ::yyyyMMdd}', {d: DAY}],
  ['{d, date, ::EEEEMMMMdy}', {d: DAY}],
  ['{d, time, ::Hms}', {d: DAY}],
  ['{d, time, ::jmz}', {d: DAY}],
  ['{d, time, ::Hma}', {d: DAY}],
  ['{n, number, ::%x100}', {n: 0.25}],
  ['{n, number}', {n: '12345678901234567890.5'}],
  ['{n, number}', {n: 12345678901234567890n}],
  ['{n, spellout}', {n: 1}],
  ['{n,}', {n: 1}],
  ['{n, number, }', {n: 1}],
  ['{n, number, ::currency/USD .##}', {n: 3}],
  ['{n, number, ::currency/USD .#}', {n: 3.25}],
  ['{n, number, ::scale/0}', {n: 5}],
  ['{n, number, ::scale/3n}', {n: 21}],
  ['{n, number, ::currency/EUR/x}', {n: 3}],
  ['{n, number, ::unit/meter/x}', {n: 3}],
  ['{n, number, ::scale/1}', {n: '12345678901234567890'}],
  ['<b></b>', {b: (chunks: string[]) => `[${chunks.length}]`}],
  ['<b>{x}</b>', {b: (chunks: string[]) => `[${chunks.length}]`, x: ''}],
  ['{k, select, a:b {x} other {y}}', {k: 'a:b'}],
  ['{n, plural, one/two {x} other {y}}', {n: 1}],
  ['{a.b}', {'a.b': 'x'}],
  ['x</b>', {}],
  ['<b >x</b >', {b: (chunks: string[]) => `[${chunks.join('')}]`}],
  ['<bé>x</bé>', {bé: (chunks: string[]) => `[${chunks.join('')}]`}],
  ['<_b>x</_b>', {_b: (chunks: string[]) => `[${chunks.join('')}]`}],
  ['<b>a } b</b>', {b: (chunks: string[]) => chunks.join('')}],
  ['{\u200Fn}', {n: 1}],
  ['{n, number,\u00A0percent}', {n: 1}],
  ['{n, plural, offset:1e1 other {#}}', {n: 1}],
  ['{n, plural, offset:1 offset:2 other {#}}', {n: 1}],
  ['{n, plural, =9007199254740993 {big} other {#}}', {n: 1}],
  [
    '<b>{n, plural, other {}}</b>',
    {b: (chunks: string[]) => `[${chunks.length}]`, n: 1},
  ],
  ['{n, number, x}', {n: 1}],
  ['{d, date, ab}', {d: DAY}],
  ['{n, number, {a}x}', {n: 1}],
  ['{n, number, {a}', {n: 1}],
  ['{n, number, ::%}', {n: 0.25}],
  ['{n, number, ::KK}', {n: 12345}],
  ['{n, number, ::currency/EUR unit-width-short}', {n: 3}],
  ['{n, number, ::sign-never}', {n: -5}],
  ['{n, number, ::+_}', {n: -5}],
  ['{n, number, ::+?}', {n: 0}],
  ['{n, plural, =+1 {one exactly} other {#}}', {n: 1}],
  ['{n, number, ::scale/0.5}', {n: 10n}],
  ['{n, number, ::scientific}', {n: 12345}],
  ['{n, number, ::engineering}', {n: 12345}],
  ['{n, number, ::compact-long}', {n: 12345}],
  ['{n, number, ::K}', {n: 12345}],
  ['{n, number, ::.00}', {n: 1.5}],
  ['{n, number, ::.0#}', {n: 1.234}],
  ['{n, number, ::,_}', {n: 12345}],
  ['{n, number, ::+!}', {n: 5}],
  ['{n, number, ::sign-except-zero}', {n: 0}],
  ['{n, number, ::currency/EUR unit-width-narrow}', {n: 3}],
  ['{n, number, percent}', {n: 0.5}],
  ['{n, number, ::scale/100}', {n: 12345678901234567890n}],
  ['{d, date, medium}', {d: DAY}],
  ['{d, date, long}', {d: DAY}],
  ['{d, time, short}', {d: DAY}],
  ['{d, time, long}', {d: DAY}],
  ['{n, select, =1 {a} other {b}}', {n: 1}],
  ['<a.b>x</a.b>', {'a.b': (chunks: string[]) => `[${chunks.join('')}]`}],
  [
    '<b>x</i>',
    {
      b: (chunks: string[]) => chunks.join(''),
      i: (chunks: string[]) => chunks.join(''),
    },
  ],
  ['<b>x', {b: (chunks: string[]) => chunks.join('')}],
];

/** intl-messageformat's result for `message`, as text. */
function intlFormat(
  message: string,
  values: Record<string, unknown>,
  locale = 'en',
): string {
  const result: unknown = new IntlMessageFormat(message, locale).format(
    values as Record<string, string>,
  );
  return Array.isArray(result) ? result.join('') : String(result);
}

/** A formatter's result as text, or `throws`. */
function outcome(format: () => unknown): string {
  try {
    const result = format();
    return Array.isArray(result) ? result.join('') : String(result);
  } catch {
    return 'throws';
  }
}

describe('messageFormat parity on messages the catalogs do not use', () => {
  it.each(EDGE_MESSAGES)(
    'formats %s the same',
    (message, values, locale = 'en') => {
      expect(outcome(() => formatMessage(message, values, locale))).toBe(
        outcome(() => intlFormat(message, values, locale)),
      );
    },
  );
});

// The differences the internationalization record lists for app-supplied
// messages, pinned beside what intl-messageformat gives.
describe('messageFormat differences from intl-messageformat', () => {
  it('formats date and time arguments in the Gregorian calendar whatever the locale calendar', () => {
    // intl-messageformat follows the locale's calendar (2569 in Thai); the
    // formatter pins Gregorian (INV10).
    const day = new Date(Date.UTC(2026, 0, 15, 13, 5, 9));
    const thai = formatMessage('{d, date, long}', {d: day}, 'th-TH');
    expect(thai).toContain('2026');
    expect(thai).not.toContain('2569');
  });

  it('returns text where a tag function returns something that is not text', () => {
    const element = {type: 'strong'};
    const values = {b: () => element};
    expect(typeof formatMessage('a <b>x</b> c', values, 'en')).toBe('string');
    expect(new IntlMessageFormat('a <b>x</b> c', 'en').format(values)).toEqual([
      'a ',
      element,
      ' c',
    ]);
  });

  it('shows a simple argument that is not text as its own text', () => {
    expect(formatMessage('{d}', {d: DAY}, 'en')).toBe(String(DAY));
    expect(new IntlMessageFormat('{d}', 'en').format({d: DAY})).toBe(DAY);
  });

  it('leaves out a number skeleton token it does not read', () => {
    expect(formatMessage('{n, number, ::@@#}', {n: 1234.5}, 'en')).toBe(
      '1,234.5',
    );
    expect(
      new IntlMessageFormat('{n, number, ::@@#}', 'en').format({n: 1234.5}),
    ).toBe('1,230');
  });

  it('leaves out a date skeleton letter it does not read, where intl-messageformat throws', () => {
    expect(formatMessage('{d, date, ::w}', {d: DAY}, 'en')).toBe(
      new IntlMessageFormat('{d, date}', 'en').format({d: DAY}),
    );
    expect(outcome(() => intlFormat('{d, date, ::w}', {d: DAY}))).toBe(
      'throws',
    );
  });
});
