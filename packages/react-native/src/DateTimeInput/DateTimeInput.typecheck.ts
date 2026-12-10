// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DateTimeInput (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import {DateTimeInput, type DateTimeInputProps} from './DateTimeInput';

const onChange = (_value: string) => undefined;

export const accepted: DateTimeInputProps[] = [
  {label: 'Start', onChange},
  {label: 'Start', value: '2026-03-21T14:30', onChange},
  {
    label: 'Start',
    value: '',
    onChange,
    min: '2026-01-01T00:00',
    max: '2026-12-31T23:59',
    hasSeconds: true,
    hourFormat: '12h',
    timeIncrement: 15,
    hasClear: true,
    placeholder: 'x',
    timePlaceholder: 'y',
    timeLabel: 'z',
    size: 'lg',
    status: {type: 'success'},
    labelTooltip: 'x',
    numberOfMonths: 2,
    weekStartsOn: 6,
    isLoading: true,
    isDisabled: true,
    disabledMessage: 'x',
    description: 'x',
    isOptional: true,
    isLabelHidden: false,
    id: 'dt',
    isHidden: false,
  },
  {
    label: 'x',
    onChange,
    presentation: 'native',
    nativePicker: 'always',
    pickerStyle: 'compact',
    calendar: 'japanese',
  },
];

export const rejected: DateTimeInputProps[] = [
  // prettier-ignore
  // @ts-expect-error text-input is TimeInput's alone
  {label: 'x', onChange, presentation: 'text-input'},
  // prettier-ignore
  // @ts-expect-error onChange is required (core marks it required)
  {label: 'x', value: '2026-03-21T14:30'},
  // prettier-ignore
  // @ts-expect-error timeIncrement is a closed set
  {label: 'x', onChange, timeIncrement: 7},
  // prettier-ignore
  // @ts-expect-error timeOptionInterval is web-only (fine-pointer preset list)
  {label: 'x', onChange, timeOptionInterval: 15},
  // prettier-ignore
  // @ts-expect-error statusVariant is not a DateTimeInput prop in core
  {label: 'x', onChange, statusVariant: 'detached'},
  // prettier-ignore
  // @ts-expect-error dateConstraints is web-only
  {label: 'x', onChange, dateConstraints: [(_date: Date) => true]},
  // prettier-ignore
  // @ts-expect-error weekStartsOn keeps the numeric arm only
  {label: 'x', onChange, weekStartsOn: 'sun'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', onChange, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', onChange, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', onChange, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', onChange, accessibilityLabel: 'x'},
];

export const handle = React.createElement(DateTimeInput, {
  label: 'x',
  onChange,
  ref: React.createRef<InputHandle>(),
});
