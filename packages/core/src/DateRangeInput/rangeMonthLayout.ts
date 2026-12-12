// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file rangeMonthLayout.ts
 * @input A calendar's month model, a month range, the week start, and the
 *   number of rows a month's title takes
 * @output The week rows of each month, where each month starts in the vertical
 *   scroll's rows, and the month a row belongs to
 * @position Internal helper of the DateRangeInput sheet's month list
 *
 * Months in the vertical scroll take only the weeks they need: Calendar's
 * variable row count, so the rows cannot drift from the grids. The shared
 * list window places rows of one pitch, so a month is a run of rows: its
 * title, then its weeks. These are pure functions, testable without a layout
 * engine.
 *
 * SYNC: When modified, update rangeMonthLayout.test.ts.
 */

import {variableWeekRowCount} from '../Calendar/hooks/useCalendarDays';
import type {DayOfWeek} from '../utils/dateTypes';
import type {MonthModel} from '../DateInput/monthGeometry';

/** The week rows of every month from `firstIndex` through `lastIndex`. */
export function weekRowsInRange(
  model: MonthModel,
  firstIndex: number,
  lastIndex: number,
  weekStartsOn: DayOfWeek,
): Uint8Array {
  const count = Math.max(0, lastIndex - firstIndex + 1);
  const rows = new Uint8Array(count);
  for (let row = 0; row < count; row++) {
    const month = model.monthAt(firstIndex + row);
    rows[row] = variableWeekRowCount(month.start, month.length, weekStartsOn);
  }
  return rows;
}

/**
 * Where each month starts in the vertical scroll's list of rows, with the
 * row count last. Every row has one pitch: a month takes `titleRows` rows
 * for its title, then `rowsPerWeek` rows for each week, so the shared list
 * window can place it.
 */
export function listRowStarts(
  weekRows: Uint8Array,
  titleRows: number,
  rowsPerWeek: number,
): Int32Array {
  const starts = new Int32Array(weekRows.length + 1);
  for (let month = 0; month < weekRows.length; month++) {
    starts[month + 1] =
      starts[month] + titleRows + rowsPerWeek * weekRows[month];
  }
  return starts;
}

/** The month that list row `row` belongs to, clamped to the list. */
export function monthAtListRow(starts: Int32Array, row: number): number {
  let low = 0;
  let high = starts.length - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (starts[middle] <= row) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return Math.max(0, low);
}
