// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Calendar (rn-library.md section 4). No runtime.
import type {CalendarProps} from './Calendar';

const onChange = (_value: string) => undefined;

export const accepted: CalendarProps[] = [
  {},
  {value: '2026-03-21', onChange},
  {
    mode: 'range',
    value: '2026-03-09/2026-03-13',
    onChange,
    numberOfMonths: 2,
    minRangeSpan: 2,
    maxRangeSpan: 7,
  },
  {
    defaultValue: '2026-03-21',
    min: '2026-01-01',
    max: '2026-12-31',
    focusDate: '2026-05-01',
    onFocusDateChange: (_focusDate: string) => undefined,
  },
  {
    hasOutsideDays: false,
    hasWeekNumbers: true,
    hasVariableRowCount: true,
    weekStartsOn: 1,
    id: 'cal',
    isHidden: false,
  },
];

export const rejected: CalendarProps[] = [
  // prettier-ignore
  // @ts-expect-error mode is closed
  {mode: 'multiple'},
  // prettier-ignore
  // @ts-expect-error numberOfMonths is 1 or 2
  {numberOfMonths: 3},
  // prettier-ignore
  // @ts-expect-error weekStartsOn keeps the numeric arm only (day names mix kinds)
  {weekStartsOn: 'mon'},
  // prettier-ignore
  // @ts-expect-error value is one string; core's DateRange object arm is not offered
  {mode: 'range', value: {start: '2026-03-09', end: '2026-03-13'}},
  // prettier-ignore
  // @ts-expect-error dateConstraints is web-only (predicates return a value)
  {dateConstraints: [(_date: Date) => true]},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only (element reference; only InputHandle is forwarded)
  {handleRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error onChange gets a string
  {onChange: (_value: {start: string}) => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
