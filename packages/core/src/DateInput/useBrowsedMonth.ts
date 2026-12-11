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
import {useState} from 'react';
import {clampIndex} from './monthGeometry';

/**
 * The month index a touch sheet shows. It starts at `anchoredMonthIndex`
 * (the opening month) and follows `setMonthIndex` once the person moves the
 * month. `minMonthIndex` and `maxMonthIndex` can narrow while the sheet is
 * mounted: the browsed month then moves into range during render, so no
 * commit shows an out-of-range month. The month scroller is keyed on the
 * range and remounts at the clamped month.
 */
export function useBrowsedMonth(
  anchoredMonthIndex: number | null,
  anchorMonthIndex: number,
  minMonthIndex: number,
  maxMonthIndex: number,
): readonly [number, (index: number | null) => void] {
  const [chosenMonthIndex, setMonthIndex] = useState<number | null>(() =>
    anchoredMonthIndex == null
      ? null
      : clampIndex(anchoredMonthIndex, minMonthIndex, maxMonthIndex),
  );
  // A hydrated sheet learns its opening month after the first render. It
  // stores that month as soon as it is known, as a browser-rendered sheet does
  // in its first render. Then a range that narrows and widens again keeps the
  // month it moved to.
  const knownMonthIndex = chosenMonthIndex ?? anchoredMonthIndex;
  const clampedChosenMonthIndex =
    knownMonthIndex == null
      ? null
      : clampIndex(knownMonthIndex, minMonthIndex, maxMonthIndex);
  // Object.is: a NaN index would otherwise never compare equal and render
  // again without end.
  if (!Object.is(clampedChosenMonthIndex, chosenMonthIndex)) {
    setMonthIndex(clampedChosenMonthIndex);
  }
  const monthIndex =
    clampedChosenMonthIndex ??
    clampIndex(anchorMonthIndex, minMonthIndex, maxMonthIndex);
  return [monthIndex, setMonthIndex];
}
