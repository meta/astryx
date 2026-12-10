// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * An engine without `Intl.DateTimeFormat#formatToParts` (NumberFormat's is the one Hermes on iOS lacks: NumberInput's
 * Return crash). Timestamp's system formats read the wall-clock parts with it; without it they must still format, not
 * throw.
 */
import {formatAbsolute} from './format';

const original = Intl.DateTimeFormat.prototype.formatToParts;
afterEach(() => {
  Object.defineProperty(Intl.DateTimeFormat.prototype, 'formatToParts', {
    value: original,
    configurable: true,
    writable: true,
  });
});

describe('Timestamp system formats without Intl.DateTimeFormat formatToParts', () => {
  it('give the same words as with formatToParts', () => {
    const ms = Date.UTC(2026, 10, 6, 7, 5, 9);
    const formats = ['system_date', 'system_time', 'system_date_time'] as const;
    const withParts = formats.map(format =>
      formatAbsolute(ms, format, 'en-US', {timeZone: 'UTC'}),
    );
    expect(withParts).toEqual([
      '2026-11-06',
      '07:05:09',
      '2026-11-06 07:05:09',
    ]);
    Object.defineProperty(Intl.DateTimeFormat.prototype, 'formatToParts', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    expect(
      formats.map(format =>
        formatAbsolute(ms, format, 'en-US', {timeZone: 'UTC'}),
      ),
    ).toEqual(withParts);
    // Midnight stays 00 under h23.
    expect(
      formatAbsolute(Date.UTC(2026, 0, 2, 0, 0, 0), 'system_time', 'en-US', {
        timeZone: 'UTC',
      }),
    ).toBe('00:00:00');
  });
});
