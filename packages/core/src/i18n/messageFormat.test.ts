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
  it('applies offset to the rule and to #', () => {
    const message =
      '{n, plural, offset:1 =0 {nobody} =1 {you} one {you and # other} other {you and # others}}';
    expect(formatMessage(message, {n: 1}, 'en')).toBe('you');
    expect(formatMessage(message, {n: 2}, 'en')).toBe('you and 1 other');
    expect(formatMessage(message, {n: 4}, 'en')).toBe('you and 3 others');
  });

  it('picks a select option, else other, and nests arguments', () => {
    const message = '{kind, select, both {both of {n, number}} other {one}}';
    expect(formatMessage(message, {kind: 'both', n: 2}, 'en')).toBe(
      'both of 2',
    );
    expect(formatMessage(message, {kind: 'x', n: 2}, 'en')).toBe('one');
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
