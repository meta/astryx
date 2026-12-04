// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file messageFormat.test.ts
 * @input formatMessage with ICU MessageFormat 1 messages and values
 * @output Unit evidence for messageFormat.ts: each argument kind, `#` and
 *   `offset:`, apostrophe quoting, and the errors the ICU parser also raises
 * @position Unit test for /packages/core/src/i18n/messageFormat.ts
 */

import {afterEach, describe, expect, it} from 'vitest';
import {__resetMessageFormatForTests, formatMessage} from './messageFormat';

afterEach(() => {
  __resetMessageFormatForTests();
});

describe('formatMessage', () => {
  it('fills simple arguments with strings and numbers', () => {
    expect(
      formatMessage('Hello {name}, {n} new', {name: 'Ada', n: 3}, 'en'),
    ).toBe('Hello Ada, 3 new');
  });

  it('formats a number argument in the locale, with the skeletons Core uses', () => {
    expect(formatMessage('{n, number}', {n: 1234.5}, 'en')).toBe('1,234.5');
    expect(formatMessage('{n, number}', {n: 1234.5}, 'de')).toBe('1.234,5');
    expect(formatMessage('{n, number, ::group-off}', {n: 1234}, 'en')).toBe(
      '1234',
    );
    expect(formatMessage('{n, number, :: .0 group-off}', {n: 1234}, 'en')).toBe(
      '1234.0',
    );
    expect(formatMessage('{n, number, percent}', {n: 0.25}, 'en')).toBe('25%');
    expect(formatMessage('{n, number, integer}', {n: 2.6}, 'en')).toBe('3');
  });

  it('picks a plural option by exact value, then by the locale rule, and fills #', () => {
    const message = '{n, plural, =0 {no items} one {# item} other {# items}}';
    expect(formatMessage(message, {n: 0}, 'en')).toBe('no items');
    expect(formatMessage(message, {n: 1}, 'en')).toBe('1 item');
    expect(formatMessage(message, {n: 1200}, 'en')).toBe('1,200 items');
    expect(
      formatMessage(
        '{n, plural, one {#} few {few} many {many} other {#}}',
        {n: 3},
        'pl',
      ),
    ).toBe('few');
  });

  it('applies offset to the rule and to #', () => {
    const message =
      '{n, plural, offset:1 =0 {nobody} =1 {you} one {you and # other} other {you and # others}}';
    expect(formatMessage(message, {n: 1}, 'en')).toBe('you');
    expect(formatMessage(message, {n: 2}, 'en')).toBe('you and 1 other');
    expect(formatMessage(message, {n: 4}, 'en')).toBe('you and 3 others');
  });

  it('picks a selectordinal option', () => {
    const message =
      '{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}';
    expect(formatMessage(message, {n: 22}, 'en')).toBe('22nd');
    expect(formatMessage(message, {n: 13}, 'en')).toBe('13th');
  });

  it('picks a select option, else other, and nests arguments', () => {
    const message = '{kind, select, both {both of {n, number}} other {one}}';
    expect(formatMessage(message, {kind: 'both', n: 2}, 'en')).toBe(
      'both of 2',
    );
    expect(formatMessage(message, {kind: 'x', n: 2}, 'en')).toBe('one');
  });

  it('formats date and time arguments in their named styles', () => {
    const value = new Date(Date.UTC(2026, 0, 15, 13, 5));
    expect(formatMessage('{d, date, short}', {d: value}, 'en')).toBe(
      new Intl.DateTimeFormat('en', {dateStyle: 'short'}).format(value),
    );
    expect(formatMessage('{d, time}', {d: value}, 'en')).toBe(
      new Intl.DateTimeFormat('en', {timeStyle: 'medium'}).format(value),
    );
  });

  it('reads apostrophe quoting as ICU does', () => {
    expect(formatMessage("It's {n}", {n: 1}, 'en')).toBe("It's 1");
    expect(formatMessage("'{n}' is ''quoted''", {n: 1}, 'en')).toBe(
      "{n} is 'quoted'",
    );
    expect(formatMessage("{n, plural, other {'#' is #}}", {n: 2}, 'en')).toBe(
      '# is 2',
    );
  });

  it('throws on a missing value and on a syntax error', () => {
    expect(() => formatMessage('{n}', {}, 'en')).toThrow('"n"');
    expect(() => formatMessage('{n, plural, one {x}}', {n: 1}, 'en')).toThrow(
      'other',
    );
    expect(() => formatMessage('{n', {n: 1}, 'en')).toThrow(SyntaxError);
  });
});
