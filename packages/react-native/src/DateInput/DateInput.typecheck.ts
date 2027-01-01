// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DateInput (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import {DateInput, type DateInputProps} from './DateInput';

const onChange = (_value: string) => undefined;

export const accepted: DateInputProps[] = [
  {label: 'Due'},
  {label: 'Due', value: '2026-03-21', onChange},
  {
    label: 'Due',
    value: '',
    onChange,
    min: '2026-01-01',
    max: '2026-12-31',
    placeholder: 'Pick',
    format: 'date_weekday',
    numberOfMonths: 2,
    weekStartsOn: 1,
    size: 'lg',
    hasClear: true,
    isLoading: true,
    isDisabled: true,
    disabledMessage: 'x',
    status: {type: 'error', message: 'x'},
    statusVariant: 'tooltip',
    labelTooltip: 'x',
    description: 'x',
    isOptional: true,
    isRequired: false,
    isLabelHidden: true,
    id: 'd',
    isHidden: false,
  },
  {label: 'Due', presentation: 'popover'},
  {label: 'Due', presentation: 'bottom-sheet'},
  {label: 'Due', presentation: 'adaptive-bottom-sheet'},
];

export const rejected: DateInputProps[] = [
  // prettier-ignore
  // @ts-expect-error text-input is TimeInput's alone (core PickerPresentation)
  {label: 'x', presentation: 'text-input'},
  // prettier-ignore
  // @ts-expect-error DateInput draws only the Astryx picker: no native surface
  {label: 'x', presentation: 'native'},
  // prettier-ignore
  // @ts-expect-error DateInput draws only the Astryx picker: no native surface
  {label: 'x', presentation: 'adaptive-native'},
  // prettier-ignore
  // @ts-expect-error not offered: DateInput draws only the Astryx picker
  {label: 'x', nativePicker: 'never'},
  // prettier-ignore
  // @ts-expect-error not offered: DateInput draws only the Astryx picker
  {label: 'x', pickerStyle: 'wheels'},
  // prettier-ignore
  // @ts-expect-error not offered: DateInput draws only the Astryx picker
  {label: 'x', calendar: 'gregory'},
  // prettier-ignore
  // @ts-expect-error label is required
  {value: '2026-03-21', onChange},
  // prettier-ignore
  // @ts-expect-error format keeps the named arm (the formatter function is not offered)
  {label: 'x', format: (value: string) => value},
  // prettier-ignore
  // @ts-expect-error weekStartsOn keeps the numeric arm only
  {label: 'x', weekStartsOn: 'mon'},
  // prettier-ignore
  // @ts-expect-error dateConstraints is web-only
  {label: 'x', dateConstraints: [(_date: Date) => true]},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', changeAction: async (_value: string) => undefined},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', width: 200},
  // prettier-ignore
  // @ts-expect-error controlXstyle is web-only
  {label: 'x', controlXstyle: {}},
  // prettier-ignore
  // @ts-expect-error onChange gets a string
  {label: 'x', onChange: (_value: Date) => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];

export const handle = React.createElement(DateInput, {
  label: 'x',
  ref: React.createRef<InputHandle>(),
});
