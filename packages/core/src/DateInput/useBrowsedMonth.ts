// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file DateInput/useBrowsedMonth.ts
 * @input The month a touch sheet opens on, and the months it can reach
 * @output useBrowsedMonth: the month the sheet shows, kept in range, and the
 *   setter for a month the person moves to
 * @position Shared by DateInput's TouchDateField and DateTimeInput's
 *   TouchDateTimeField, so both sheets keep their browsed month in range the
 *   same way.
 */
import {useCallback} from 'react';
import {useDraftState} from '../hooks/useDraftState';
import {clampIndex} from './monthGeometry';

/**
 * The month index a touch sheet shows. It starts at `anchoredMonthIndex`
 * (the opening month) and follows `setMonthIndex` once the person moves the
 * month. `minMonthIndex` and `maxMonthIndex` can narrow while the sheet is
 * mounted: the browsed month then moves into range during render, so no
 * commit shows an out-of-range month. A range that widens again keeps that
 * month. The month scroller is keyed on the range and remounts at the clamped
 * month.
 */
export function useBrowsedMonth(
  anchoredMonthIndex: number | null,
  anchorMonthIndex: number,
  minMonthIndex: number,
  maxMonthIndex: number,
): readonly [number, (index: number | null) => void] {
  // The draft has no source that changes. A hydrated sheet learns its opening
  // month after the first render: the draft then reads that month, and the
  // clamp below stores it in that same render. A source change would drop
  // that render's edit.
  const openingMonthIndex = useCallback(
    () => anchoredMonthIndex,
    [anchoredMonthIndex],
  );
  const [draftMonthIndex, setMonthIndex] = useDraftState<null, number | null>(
    null,
    openingMonthIndex,
  );
  const clampedMonthIndex =
    draftMonthIndex == null
      ? null
      : clampIndex(draftMonthIndex, minMonthIndex, maxMonthIndex);
  // Object.is: a NaN index would otherwise never compare equal and render
  // again without end.
  if (!Object.is(clampedMonthIndex, draftMonthIndex)) {
    setMonthIndex(clampedMonthIndex);
  }
  const monthIndex =
    clampedMonthIndex ??
    clampIndex(anchorMonthIndex, minMonthIndex, maxMonthIndex);
  return [monthIndex, setMonthIndex];
}
