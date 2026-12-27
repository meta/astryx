// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeParser.test.ts
 * @input Uses vitest, timeParser utilities
 * @output Unit tests for time parsing and formatting
 * @position Testing; validates timeParser.ts implementation
 *
 * SYNC: When timeParser.ts changes, update tests to match new behavior
 */

import {describe, it, expect} from 'vitest';
import {
  createISOTimeString,
  parseISOTime,
  formatISOTime,
  formatDisplayTime12h,
  formatDisplayTime24h,
  parseTimeInput,
  compareTime,
  isTimeInRange,
  adjustTime,
  clampTime,
  type ISOTimeString,
} from './timeParser';

describe('parseISOTime', () => {
  it('parses HH:MM format', () => {
    expect(parseISOTime('14:30')).toEqual({hour: 14, minute: 30, second: 0});
    expect(parseISOTime('00:00')).toEqual({hour: 0, minute: 0, second: 0});
    expect(parseISOTime('23:59')).toEqual({hour: 23, minute: 59, second: 0});
  });

  it('parses HH:MM:SS format', () => {
    expect(parseISOTime('14:30:45')).toEqual({
      hour: 14,
      minute: 30,
      second: 45,
    });
    expect(parseISOTime('00:00:00')).toEqual({hour: 0, minute: 0, second: 0});
    expect(parseISOTime('23:59:59')).toEqual({
      hour: 23,
      minute: 59,
      second: 59,
    });
  });

  it('returns null for invalid formats', () => {
    expect(parseISOTime('')).toBeNull();
    expect(parseISOTime('14')).toBeNull();
    expect(parseISOTime('14:30:45:00')).toBeNull();
    expect(parseISOTime('25:00')).toBeNull();
    expect(parseISOTime('14:60')).toBeNull();
    expect(parseISOTime('14:30:60')).toBeNull();
    expect(parseISOTime('abc')).toBeNull();
  });
});

describe('createISOTimeString', () => {
  it('normalizes a valid time', () => {
    expect(createISOTimeString('14:30')).toBe('14:30');
    expect(createISOTimeString('9:05')).toBe('09:05');
    expect(createISOTimeString('14:30:45')).toBe('14:30:45');
  });

  it('accepts what main read as the right time', () => {
    expect(createISOTimeString(' 14:30 ')).toBe('14:30');
    expect(createISOTimeString('14:30:15.250')).toBe('14:30:15');
  });

  it('rejects a 12-hour time instead of reading it 12 hours off', () => {
    expect(createISOTimeString('2:30 PM')).toBeNull();
    expect(createISOTimeString('2:30pm')).toBeNull();
  });

  it('rejects a field with anything but digits', () => {
    expect(createISOTimeString('14:30abc')).toBeNull();
    expect(createISOTimeString('14.9:30')).toBeNull();
    expect(createISOTimeString('1e1:30')).toBeNull();
    expect(createISOTimeString('14:30:00Z')).toBeNull();
    expect(createISOTimeString('14:30.5')).toBeNull();
  });

  it('rejects a field with more than two digits', () => {
    expect(createISOTimeString('014:30')).toBeNull();
  });

  it('answers null for a value that is not a string', () => {
    expect(createISOTimeString(undefined as unknown as string)).toBeNull();
    expect(createISOTimeString(null as unknown as string)).toBeNull();
  });

  it('rejects an out-of-range time', () => {
    expect(createISOTimeString('24:00')).toBeNull();
    expect(createISOTimeString('14:60')).toBeNull();
  });
});

describe('formatISOTime', () => {
  it('formats without seconds', () => {
    expect(formatISOTime({hour: 14, minute: 30, second: 0})).toBe('14:30');
    expect(formatISOTime({hour: 0, minute: 0, second: 0})).toBe('00:00');
    expect(formatISOTime({hour: 9, minute: 5, second: 0})).toBe('09:05');
  });

  it('formats with seconds', () => {
    expect(formatISOTime({hour: 14, minute: 30, second: 45}, true)).toBe(
      '14:30:45',
    );
    expect(formatISOTime({hour: 0, minute: 0, second: 0}, true)).toBe(
      '00:00:00',
    );
    expect(formatISOTime({hour: 9, minute: 5, second: 3}, true)).toBe(
      '09:05:03',
    );
  });
});

describe('formatDisplayTime12h', () => {
  it('formats AM times', () => {
    expect(formatDisplayTime12h('00:00' as ISOTimeString)).toBe('12:00 AM');
    expect(formatDisplayTime12h('01:30' as ISOTimeString)).toBe('1:30 AM');
    expect(formatDisplayTime12h('11:59' as ISOTimeString)).toBe('11:59 AM');
  });

  it('formats PM times', () => {
    expect(formatDisplayTime12h('12:00' as ISOTimeString)).toBe('12:00 PM');
    expect(formatDisplayTime12h('13:30' as ISOTimeString)).toBe('1:30 PM');
    expect(formatDisplayTime12h('23:59' as ISOTimeString)).toBe('11:59 PM');
  });

  it('formats with seconds', () => {
    expect(formatDisplayTime12h('14:30:45' as ISOTimeString, true)).toBe(
      '2:30:45 PM',
    );
  });

  it('handles undefined', () => {
    expect(formatDisplayTime12h(undefined)).toBe('');
  });
});

describe('formatDisplayTime24h', () => {
  it('formats times', () => {
    expect(formatDisplayTime24h('00:00' as ISOTimeString)).toBe('00:00');
    expect(formatDisplayTime24h('14:30' as ISOTimeString)).toBe('14:30');
    expect(formatDisplayTime24h('23:59' as ISOTimeString)).toBe('23:59');
  });

  it('formats with seconds', () => {
    expect(formatDisplayTime24h('14:30:45' as ISOTimeString, true)).toBe(
      '14:30:45',
    );
  });

  it('handles undefined', () => {
    expect(formatDisplayTime24h(undefined)).toBe('');
  });
});

describe('parseTimeInput', () => {
  it('parses 12-hour format with AM/PM', () => {
    expect(parseTimeInput('2:30 PM')).toBe('14:30');
    expect(parseTimeInput('2:30pm')).toBe('14:30');
    expect(parseTimeInput('2:30 pm')).toBe('14:30');
    expect(parseTimeInput('12:00 AM')).toBe('00:00');
    expect(parseTimeInput('12:00 PM')).toBe('12:00');
    expect(parseTimeInput('11:59 PM')).toBe('23:59');
  });

  it('parses 24-hour format', () => {
    expect(parseTimeInput('14:30')).toBe('14:30');
    expect(parseTimeInput('00:00')).toBe('00:00');
    expect(parseTimeInput('23:59')).toBe('23:59');
  });

  it('parses compact formats', () => {
    expect(parseTimeInput('1430')).toBe('14:30');
    expect(parseTimeInput('0000')).toBe('00:00');
    expect(parseTimeInput('0230pm')).toBe('14:30');
    expect(parseTimeInput('1230am')).toBe('00:30');
    expect(parseTimeInput('023045pm', true)).toBe('14:30:45');
  });

  it('parses hour-only with meridiem', () => {
    expect(parseTimeInput('2pm')).toBe('14:00');
    expect(parseTimeInput('2 PM')).toBe('14:00');
    expect(parseTimeInput('12am')).toBe('00:00');
    expect(parseTimeInput('12pm')).toBe('12:00');
  });

  it('parses dotted meridiems (a.m./p.m.)', () => {
    expect(parseTimeInput('2:30 p.m.')).toBe('14:30');
    expect(parseTimeInput('2:30 P.M.')).toBe('14:30');
    expect(parseTimeInput('2:30 p.m')).toBe('14:30');
    expect(parseTimeInput('12 a.m.')).toBe('00:00');
    expect(parseTimeInput('12 p.m.')).toBe('12:00');
    expect(parseTimeInput('2 p.m.')).toBe('14:00');
  });

  it.each([
    '9:00 AM - 5:00 PM',
    '10:00 AM to 2:00 PM',
    '2:30 PM,',
    '2:30 PM EST',
    '14:30:15extra',
  ])('rejects trailing text in %s', (input) => {
    expect(parseTimeInput(input)).toBeNull();
  });

  it('still accepts a single time with fractional seconds and a meridiem', () => {
    expect(parseTimeInput('2:30:15.250 p.m.', true)).toBe('14:30:15');
  });

  it('returns null for invalid input', () => {
    expect(parseTimeInput('')).toBeNull();
    expect(parseTimeInput('abc')).toBeNull();
    expect(parseTimeInput('25:00')).toBeNull();
    expect(parseTimeInput('13:00 PM')).toBeNull(); // 13 is invalid in 12h format
    expect(parseTimeInput('13:00 p.m.')).toBeNull(); // dotted variant rejected too
  });
});

describe('compareTime', () => {
  it('compares times correctly', () => {
    expect(
      compareTime('14:30' as ISOTimeString, '14:30' as ISOTimeString),
    ).toBe(0);
    expect(
      compareTime('14:30' as ISOTimeString, '14:31' as ISOTimeString),
    ).toBeLessThan(0);
    expect(
      compareTime('14:31' as ISOTimeString, '14:30' as ISOTimeString),
    ).toBeGreaterThan(0);
    expect(
      compareTime('00:00' as ISOTimeString, '23:59' as ISOTimeString),
    ).toBeLessThan(0);
  });

  it('handles undefined', () => {
    expect(compareTime(undefined, undefined)).toBe(0);
    expect(compareTime('14:30' as ISOTimeString, undefined)).toBeGreaterThan(0);
    expect(compareTime(undefined, '14:30' as ISOTimeString)).toBeLessThan(0);
  });
});

describe('isTimeInRange', () => {
  it('returns true when in range', () => {
    expect(
      isTimeInRange(
        '14:30' as ISOTimeString,
        '09:00' as ISOTimeString,
        '18:00' as ISOTimeString,
      ),
    ).toBe(true);
    expect(
      isTimeInRange(
        '09:00' as ISOTimeString,
        '09:00' as ISOTimeString,
        '18:00' as ISOTimeString,
      ),
    ).toBe(true);
    expect(
      isTimeInRange(
        '18:00' as ISOTimeString,
        '09:00' as ISOTimeString,
        '18:00' as ISOTimeString,
      ),
    ).toBe(true);
  });

  it('returns false when out of range', () => {
    expect(
      isTimeInRange(
        '08:59' as ISOTimeString,
        '09:00' as ISOTimeString,
        '18:00' as ISOTimeString,
      ),
    ).toBe(false);
    expect(
      isTimeInRange(
        '18:01' as ISOTimeString,
        '09:00' as ISOTimeString,
        '18:00' as ISOTimeString,
      ),
    ).toBe(false);
  });

  it('handles undefined min/max', () => {
    expect(isTimeInRange('14:30' as ISOTimeString, undefined, undefined)).toBe(
      true,
    );
    expect(
      isTimeInRange(
        '14:30' as ISOTimeString,
        '09:00' as ISOTimeString,
        undefined,
      ),
    ).toBe(true);
    expect(
      isTimeInRange(
        '14:30' as ISOTimeString,
        undefined,
        '18:00' as ISOTimeString,
      ),
    ).toBe(true);
  });
});

describe('adjustTime', () => {
  it('returns the input unchanged for non-finite deltas', () => {
    // -Infinity previously spun the wrap-around loop forever;
    // NaN previously produced the corrupt string "NaN:NaN".
    expect(adjustTime('10:00' as ISOTimeString, -Infinity)).toBe('10:00');
    expect(adjustTime('10:00' as ISOTimeString, Infinity)).toBe('10:00');
    expect(adjustTime('10:00' as ISOTimeString, NaN)).toBe('10:00');
  });

  it('returns the input unchanged for a fractional delta', () => {
    // `increment` is documented as minutes and typed `number`, so a caller can
    // hand ArrowUp a fraction. A fractional minute reaching formatISOTime is
    // not rounded: it pads to "30.5" and the field is left holding a string
    // that is no longer a parseable time.
    expect(adjustTime('10:30' as ISOTimeString, 0.5)).toBe('10:30');
    expect(adjustTime('10:30:45' as ISOTimeString, -0.5, true)).toBe(
      '10:30:45',
    );
  });

  it('wraps large negative deltas in constant time', () => {
    expect(adjustTime('10:00' as ISOTimeString, -1440 * 1e7)).toBe('10:00');
    expect(adjustTime('10:00' as ISOTimeString, -1440 * 1e7 - 30)).toBe(
      '09:30',
    );
  });

  it('adds minutes', () => {
    expect(adjustTime('14:30' as ISOTimeString, 15)).toBe('14:45');
    expect(adjustTime('14:30' as ISOTimeString, 30)).toBe('15:00');
  });

  it('subtracts minutes', () => {
    expect(adjustTime('14:30' as ISOTimeString, -15)).toBe('14:15');
    expect(adjustTime('14:30' as ISOTimeString, -30)).toBe('14:00');
  });

  it('wraps around midnight', () => {
    expect(adjustTime('23:30' as ISOTimeString, 60)).toBe('00:30');
    expect(adjustTime('00:30' as ISOTimeString, -60)).toBe('23:30');
  });
});

describe('clampTime', () => {
  const t = (value: string) => value as ISOTimeString;

  it('brings a time outside the bounds onto the bound', () => {
    expect(clampTime(t('08:00'), t('09:00'))).toBe('09:00');
    expect(clampTime(t('18:00'), undefined, t('17:00'))).toBe('17:00');
    expect(clampTime(t('12:00'), t('09:00'), t('17:00'))).toBe('12:00');
  });

  it('keeps a bound with seconds when the time shows seconds', () => {
    expect(clampTime(t('08:00:00'), t('09:00:30'), undefined, true)).toBe(
      '09:00:30',
    );
  });

  it('without seconds, gives the nearest whole minute inside a bound between minutes', () => {
    expect(clampTime(t('08:00'), t('09:00:30'))).toBe('09:01');
    expect(clampTime(t('18:00'), undefined, t('17:00:30'))).toBe('17:00');
  });

  it('without a whole minute inside the range, keeps the bound itself', () => {
    // A minimum inside the last minute of the day has no whole minute after it,
    // and a range narrower than a minute has none at all. Rounding either one
    // answers below the minimum the caller set, so the bound is the only time
    // the range holds, seconds and all.
    expect(clampTime(t('12:00'), t('23:59:30'))).toBe('23:59:30');
    expect(clampTime(t('12:00'), t('23:59:01'))).toBe('23:59:01');
    expect(clampTime(t('09:00'), t('10:30:45'), t('10:30:59'))).toBe(
      '10:30:45',
    );
    // The maximum side reaches the same shape when a minimum blocks the whole
    // minute below it.
    expect(clampTime(t('23:59:59'), t('23:59:45'), t('23:59:50'))).toBe(
      '23:59:50',
    );
  });
});
