// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ExampleState} from '../examples/types';
import {Calendar, type CalendarProps} from './Calendar';
import {CALENDAR_CONTRACT} from './Calendar.contract';

/** A controlled calendar whose value lives in the example state. */
function controlled(initial: string) {
  return (
    props: Partial<CalendarProps>,
    state: ExampleState<CalendarProps>,
  ) => {
    const [value, setValue] = state.useValue('value', props.value ?? initial);
    return <Calendar {...props} value={value ?? initial} onChange={setValue} />;
  };
}

export const examples = defineExamples<CalendarProps>({
  name: 'Calendar',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'dateConstraints is web-only (an array of predicates that return a value; only void callbacks are portable today), so specific dates such as weekends cannot be disabled; min/max still bound the selection.',
    },
    {
      kind: 'missing',
      text: 'A value is one string: `YYYY-MM-DD`, or the ISO 8601 interval `start/end` in range mode (core’s DateRange object arm mixes kinds); no selection is `’’` (core: null). onChange reports a range once both ends are picked, never the half-picked start.',
    },
    {
      kind: 'missing',
      text: 'weekStartsOn takes the numbers 0–6 only; core’s day names (`’mon’`) mix kinds with them.',
    },
    {
      kind: 'missing',
      text: 'handleRef (navigateTo) is not offered: refs are web element references here and the library forwards a ref only as InputHandle, on text fields; drive the visible month with focusDate/onFocusDateChange.',
    },
    {
      kind: 'missing',
      text: 'The grid is Gregorian: a locale whose default calendar is another (th-TH-u-ca-buddhist) still gets Gregorian months and years, labelled by Intl in its language.',
    },
    {
      kind: 'platform',
      text: '“today”, the month words, weekday names and day periods come from Intl for the locale; where the engine lacks a form, the strings catalog’s words are used (English unless an app overrides them).',
    },
    {
      kind: 'missing',
      text: 'No arrow-key grid navigation: day buttons are separate screen-reader elements (swipe through them); the month header title is a heading.',
    },
  ],
  nativeAdditions: ['swipe navigation'],
  platforms: ['ios', 'android'],
  grid: ['mode', 'numberOfMonths'],
  examples: [
    {
      id: 'default',
      title: 'Single date',
      props: {
        ...seed<CalendarProps>('Calendar', CALENDAR_CONTRACT),
        value: '2026-03-21',
      },
      render: controlled('2026-03-21'),
    },
    {
      id: 'range',
      title: 'Date range',
      description:
        'Pick a start, then an end; the days between fill in. The value is an ISO 8601 interval.',
      props: {mode: 'range', value: '2026-03-09/2026-03-13'},
      render: controlled('2026-03-09/2026-03-13'),
    },
    {
      id: 'two-months',
      title: 'Two months',
      description:
        'Side by side when there is room for both; stacked on a narrow phone.',
      props: {mode: 'range', numberOfMonths: 2, value: '2026-03-28/2026-04-03'},
      render: controlled('2026-03-28/2026-04-03'),
    },
    {
      id: 'bounded-window',
      title: 'Bounded window',
      description:
        'Days outside min and max are disabled; navigation stops at the ends.',
      props: {value: '2026-03-18', min: '2026-03-10', max: '2026-04-20'},
      render: controlled('2026-03-18'),
    },
    {
      id: 'range-spans',
      title: 'Range between 2 and 7 days',
      description:
        'After a start is picked, only ranges of 2 to 7 days can end.',
      props: {
        mode: 'range',
        minRangeSpan: 2,
        maxRangeSpan: 7,
        value: '2026-03-16/2026-03-19',
      },
      render: controlled('2026-03-16/2026-03-19'),
    },
    {
      id: 'controlled-month',
      title: 'Controlled visible month',
      description:
        'focusDate and onFocusDateChange drive navigation; the selection stays where it is.',
      props: {value: '2026-03-21', focusDate: '2026-05-01'},
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? '2026-03-21',
        );
        const [focus, setFocus] = state.useValue(
          'focusDate',
          props.focusDate ?? '2026-05-01',
        );
        return (
          <Calendar
            {...props}
            value={value ?? ''}
            onChange={setValue}
            focusDate={focus ?? '2026-05-01'}
            onFocusDateChange={setFocus}
          />
        );
      },
    },
  ],
  stories: [
    {
      id: 'no-outside-days',
      label: 'No outside days',
      props: {hasOutsideDays: false},
    },
    {
      id: 'week-numbers-monday-start',
      label: 'Week numbers, Monday start',
      props: {hasWeekNumbers: true, weekStartsOn: 1},
    },
    {
      id: 'variable-rows',
      label: 'Variable rows',
      props: {hasVariableRowCount: true},
    },
    {
      id: 'saturday-start',
      label: 'Week starts on Saturday',
      props: {weekStartsOn: 6},
    },
    {
      id: 'six-week-month',
      label: 'A month that needs six rows',
      props: {value: '2026-08-15', hasVariableRowCount: true},
    },
    {id: 'leap-day', label: 'Leap day selected', props: {value: '2028-02-29'}},
    {id: 'no-value', label: 'Nothing selected', props: {value: ''}},
    {
      id: 'day-marks',
      label: 'Day marks, including large counts',
      props: {
        dayMarks: [
          {date: '2026-03-03', count: 1},
          {date: '2026-03-10', count: 3},
          {date: '2026-03-21', count: 12},
          {date: '2026-03-27', count: 999},
        ],
      },
    },
    {
      id: 'single-day-window',
      label: 'Min and max on the same day',
      example: 'bounded-window',
      props: {value: '2026-03-18', min: '2026-03-18', max: '2026-03-18'},
    },
    {
      id: 'range-one-day',
      label: 'Range of one day',
      example: 'range',
      props: {value: '2026-03-10/2026-03-10'},
    },
    {
      id: 'range-start-only',
      label: 'Range with only a start',
      example: 'range',
      props: {value: '2026-03-10'},
    },
    {
      id: 'range-across-years',
      label: 'Range across the new year',
      example: 'two-months',
      props: {value: '2026-12-28/2027-01-04'},
    },
    {
      id: 'range-long',
      label: 'Range longer than a month',
      example: 'range',
      props: {value: '2026-02-20/2026-04-10'},
    },
    {
      id: 'no-swipe',
      label: 'Swipe navigation off',
      props: {hasSwipeNavigation: false},
    },
    {
      id: 'everything-on',
      label: 'Two months, week numbers, marks and no outside days',
      example: 'two-months',
      props: {
        hasWeekNumbers: true,
        hasOutsideDays: false,
        hasVariableRowCount: true,
        weekStartsOn: 1,
        dayMarks: [
          {date: '2026-03-30', count: 2},
          {date: '2026-04-02', count: 5},
        ],
      },
    },
  ],
});
