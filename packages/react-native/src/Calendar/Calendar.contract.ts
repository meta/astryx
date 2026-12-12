// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Calendar/Calendar.doc.mjs) with this library's additions (./Calendar.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   dateConstraints (array item: callback returns a value; only void callbacks are portable today)
//   handleRef (web element reference)
//   calendar (non-Gregorian calendars: the grid draws Gregorian months)
// diverges from upstream:
//   dayMarks (Core Calendar draws no per-day indicator; a month view of a calendar app marks the days that have events)
//   hasSwipeNavigation (Core Calendar moves months by its arrows only; a phone calendar's month view also follows a horizontal swipe)
//   backGesture (Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component)
// library additions (core does not document them; offered on iOS and Android): dayMarks, hasSwipeNavigation, backGesture
// type overrides:
//   value (doc type replaced by `string`, DECISIONS A5)
//   defaultValue (doc type replaced by `string`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string) => void`, DECISIONS A5)
//   min (doc type replaced by `string`, DECISIONS A5)
//   max (doc type replaced by `string`, DECISIONS A5)
//   focusDate (doc type replaced by `string`, DECISIONS A5)
//   onFocusDateChange (doc type replaced by `(focusDate: string) => void`, DECISIONS A5)
//   weekStartsOn (doc type replaced by `0 | 1 | 2 | 3 | 4 | 5 | 6`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Calendar core contract: shared by iOS and Android. */
export interface CalendarCoreProps extends AstryxSharedBaseProps {
  /** Selection mode. */
  mode?: 'single' | 'range';
  /** Controlled selected value. Use null for no selection; omit value or pass undefined for uncontrolled mode. */
  value?: string;
  /** Uncontrolled default value. */
  defaultValue?: string;
  /** Selection callback. */
  onChange?: (value: string) => void;
  /** Number of months to display. */
  numberOfMonths?: 1 | 2;
  /** Minimum selectable date. */
  min?: string;
  /** Maximum selectable date. */
  max?: string;
  /** Range mode: max days a range may span, both endpoints counted (7 = a 7-day window). Caps the window from the picked start; before a start is picked every day stays selectable. */
  maxRangeSpan?: number;
  /** Range mode: min days a range must span, both endpoints counted (2 forbids a single-day range). Clicking the start again commits a one-day range when allowed, or cancels the in-progress selection when the minimum is longer. Default 1. */
  minRangeSpan?: number;
  /** Controlled visible month. Unset, the calendar opens on the selected date, else on today clamped into the min/max window. */
  focusDate?: string;
  /** Navigation callback. */
  onFocusDateChange?: (focusDate: string) => void;
  /** Show days from adjacent months. */
  hasOutsideDays?: boolean;
  /** Show ISO 8601 week numbers. They are ISO 8601 week numbers in every calendar system. */
  hasWeekNumbers?: boolean;
  /** Give each month only the rows it needs. The default fixed 6-row grid keeps the same height from month to month; a variable row count trades that fixed height for a more compact grid. */
  hasVariableRowCount?: boolean;
  /** First day of week. Accepts a number (0=Sunday) or a three-letter day name (e.g. "mon"). */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Days that carry items (a calendar's events): each listed day of the shown month draws up to three dots under its disc, in the secondary ink, and its spoken name adds the count ('3 events', strings.calendarDayMarks). */
  dayMarks?: ReadonlyArray<{date: string; count: number}>;
  /** A horizontal swipe on the day grid moves to the next or previous month (toward the reading direction: mirrored under RTL), within min/max, as the arrows do. The grid registers as a gesture owner of left and right drags, so a navigator above it defers them. Default false. */
  hasSwipeNavigation?: boolean;
  /** When the back gesture may begin on a drag that starts on the day grid (with hasSwipeNavigation). Unset: the month swipe keeps its horizontal drags (the content-wide back swipe yields to it). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other way still changes month); 'never' keeps both directions. Under every value the leading screen-edge strip still goes back on iOS. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
}

export const CALENDAR_CONTRACT: ContractData = {
  name: 'Calendar',
  baseTarget: 'root',
  core: {
    mode: {
      kind: 'enum',
      required: false,
      values: ['single', 'range'],
      default: 'single',
    },
    value: {kind: 'string', required: false},
    defaultValue: {kind: 'string', required: false},
    onChange: {kind: 'fn', required: false},
    numberOfMonths: {
      kind: 'numberEnum',
      required: false,
      values: [1, 2],
      default: 1,
    },
    min: {kind: 'string', required: false},
    max: {kind: 'string', required: false},
    maxRangeSpan: {kind: 'number', required: false},
    minRangeSpan: {kind: 'number', required: false},
    focusDate: {kind: 'string', required: false},
    onFocusDateChange: {kind: 'fn', required: false},
    hasOutsideDays: {kind: 'boolean', required: false, default: true},
    hasWeekNumbers: {kind: 'boolean', required: false, default: false},
    hasVariableRowCount: {kind: 'boolean', required: false, default: false},
    weekStartsOn: {
      kind: 'numberEnum',
      required: false,
      values: [0, 1, 2, 3, 4, 5, 6],
      default: 0,
    },
    dayMarks: {kind: 'array', required: false},
    hasSwipeNavigation: {kind: 'boolean', required: false},
    backGesture: {
      kind: 'enum',
      required: false,
      values: ['always', 'atLeadingEdge', 'never'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['dateConstraints', 'handleRef', 'calendar'],
  divergesFromUpstream: ['dayMarks', 'hasSwipeNavigation', 'backGesture'],
  typeOverrides: [
    'value',
    'defaultValue',
    'onChange',
    'min',
    'max',
    'focusDate',
    'onFocusDateChange',
    'weekStartsOn',
  ],
};
