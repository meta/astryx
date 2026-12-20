// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Calendar — a month grid for picking a date or a date range (core Calendar).
 * @input mode, value/defaultValue + onChange (ISO date, or an ISO 8601 `start/end` interval in range mode), numberOfMonths,
 *   min/max, minRangeSpan/maxRangeSpan, focusDate + onFocusDateChange, hasOutsideDays, hasWeekNumbers,
 *   hasVariableRowCount, weekStartsOn; id/isHidden on the root
 * @output Month header (title, previous/next buttons that mirror under RTL), weekday row, day buttons (selected,
 *   in-range, today, disabled, outside), optional ISO week numbers
 * @position Inline in a screen, or inside a BottomSheet (DateInput, DateTimeInput, DateRangeInput draw it there)
 * RN/system control: none fits. React Native core has no calendar or date picker view (DatePickerIOS and
 *   DatePickerAndroid were removed; the community picker is a dependency the library may not add), and an OS wheel
 *   cannot show a month grid, ranges or week numbers. Day buttons are RN `Pressable`s; dates use the JS `Date` (UTC)
 *   and words/numerals `Intl` for the InternationalizationProvider locale, with no date library.
 * Composition: internal/CalendarView (shared with the B15 inputs); B03 IconButton for navigation.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import type {CalendarCoreProps} from './Calendar.contract';
import {CalendarView} from './internal/CalendarView';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {inspectProps} from '../platform/inspect/registry';
import {reportUnknownProps} from '../../platform/src/warnings';

export type CalendarProps = CalendarCoreProps & RNBaseProps;

export function Calendar(props: CalendarProps): React.JSX.Element {
  useInspectable('Calendar', props);
  if (__DEV__) {
    reportUnknownProps('Calendar', props);
  }
  return <CalendarView {...inspectProps(props)} isStandalone />;
}
