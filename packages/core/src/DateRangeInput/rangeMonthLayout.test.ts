// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file rangeMonthLayout.test.ts
 * @input vitest, the month list's pure layout math
 * @output Tests week rows per month, month offsets, the month at a scroll
 *   position, and the mounted window
 * @position Testing for rangeMonthLayout.ts
 */

import {Temporal as TemporalPolyfill} from 'temporal-polyfill/full';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createMonthModel, toMonthIndex} from '../DateInput/monthGeometry';
import {
  listRowStarts,
  monthAtListRow,
  weekRowsInRange,
} from './rangeMonthLayout';

const gregory = createMonthModel('gregory');

const host = globalThis as {Temporal?: unknown};
const hadTemporal = host.Temporal != null;
beforeAll(() => {
  if (!hadTemporal) {
    host.Temporal = TemporalPolyfill;
  }
});
afterAll(() => {
  if (!hadTemporal) {
    delete host.Temporal;
  }
});

describe('weekRowsInRange', () => {
  it('counts the weeks each month needs from its first weekday and length', () => {
    const february = toMonthIndex(2026, 2);
    // February 2026 starts on a Sunday and has 28 days: four rows. March
    // starts on a Sunday and has 31: five.
    expect(
      Array.from(weekRowsInRange(gregory, february, february + 1, 0)),
    ).toEqual([4, 5]);
    // With Monday first, the Sunday start sits in the last column: five rows.
    expect(Array.from(weekRowsInRange(gregory, february, february, 1))).toEqual(
      [5],
    );
    // August 2026 starts on a Saturday and has 31 days: six rows.
    const august = toMonthIndex(2026, 8);
    expect(Array.from(weekRowsInRange(gregory, august, august, 0))).toEqual([
      6,
    ]);
  });

  it('counts the Persian months the calendar lays out', () => {
    const persian = createMonthModel('persian');
    const rows = weekRowsInRange(
      persian,
      persian.indexOf({year: 2026, month: 3, day: 21}),
      persian.indexOf({year: 2027, month: 3, day: 20}),
      6,
    );
    expect(rows).toHaveLength(12);
    for (const count of rows) {
      expect(count).toBeGreaterThanOrEqual(5);
      expect(count).toBeLessThanOrEqual(6);
    }
  });
});

describe('the list rows of the vertical scroll', () => {
  const weeks = Uint8Array.from([5, 4, 6, 5]);

  it('starts each month after the title and week rows before it', () => {
    expect(Array.from(listRowStarts(weeks, 1, 1))).toEqual([0, 6, 11, 18, 24]);
    expect(Array.from(listRowStarts(weeks, 3, 2))).toEqual([0, 13, 24, 39, 52]);
  });

  it('finds the month a row belongs to, clamped to the list', () => {
    const starts = listRowStarts(weeks, 1, 1);
    expect(monthAtListRow(starts, -3)).toBe(0);
    expect(monthAtListRow(starts, 0)).toBe(0);
    expect(monthAtListRow(starts, 5)).toBe(0);
    expect(monthAtListRow(starts, 6)).toBe(1);
    expect(monthAtListRow(starts, 17)).toBe(2);
    expect(monthAtListRow(starts, 23)).toBe(3);
    expect(monthAtListRow(starts, 500)).toBe(3);
  });
});
