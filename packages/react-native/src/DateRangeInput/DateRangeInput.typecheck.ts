// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DateRangeInput (rn-library.md section 4). No runtime.
import type {DateRangeInputProps} from './DateRangeInput';
import type {DateRange} from './DateRangeInput.contract';

const value: DateRange = {start: '2026-03-09', end: '2026-03-13'};
const onChange = (_value: DateRange) => undefined;

export const accepted: DateRangeInputProps[] = [
  {label: 'Period', value, onChange},
  {
    label: 'Period',
    value: {start: '', end: ''},
    onChange,
    presets: [{label: 'Week', value}],
    min: '2026-01-01',
    max: '2026-12-31',
    minRangeSpan: 2,
    maxRangeSpan: 7,
    hasClear: false,
    placeholder: 'x',
    size: 'sm',
    status: {type: 'error', message: 'x'},
    statusVariant: 'detached',
    labelTooltip: 'x',
    numberOfMonths: 1,
    weekStartsOn: 1,
    isLoading: true,
    isDisabled: true,
    disabledMessage: 'x',
    description: 'x',
    isRequired: true,
    isLabelHidden: false,
    id: 'r',
    isHidden: false,
  },
  {
    label: 'Period',
    value,
    onChange,
    presentation: 'adaptive-native',
    calendar: 'gregory',
  },
];

export const rejected: DateRangeInputProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required
  {label: 'x', onChange},
  // prettier-ignore
  // @ts-expect-error text-input is TimeInput's alone
  {label: 'x', value, onChange, presentation: 'text-input'},
  // prettier-ignore
  // @ts-expect-error pickerStyle is not offered on DateRangeInput (its iOS sheet has one layout)
  {label: 'x', value, onChange, pickerStyle: 'inline'},
  // prettier-ignore
  // @ts-expect-error onChange is required
  {label: 'x', value},
  // prettier-ignore
  // @ts-expect-error null is not portable: no range is {start: '', end: ''}
  {label: 'x', value: null, onChange},
  // prettier-ignore
  // @ts-expect-error a preset needs a label and a range
  {label: 'x', value, onChange, presets: [{label: 'Week'}]},
  // prettier-ignore
  // @ts-expect-error dateConstraints is web-only
  {label: 'x', value, onChange, dateConstraints: [(_date: Date) => true]},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only
  {label: 'x', value, onChange, changeAction: async (_value: DateRange) => undefined},
  // prettier-ignore
  // @ts-expect-error weekStartsOn keeps the numeric arm only
  {label: 'x', value, onChange, weekStartsOn: 'mon'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value, onChange, width: 300},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value, onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', value, onChange, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', value, onChange, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value, onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value, onChange, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value, onChange, accessibilityLabel: 'x'},
];
