// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TimeInput (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import {TimeInput, type TimeInputProps} from './TimeInput';

const onChange = (_value: string) => undefined;

export const accepted: TimeInputProps[] = [
  {label: 'Start'},
  {label: 'Start', value: '14:30', onChange},
  {
    label: 'Start',
    value: '14:30:05',
    onChange,
    min: '09:00',
    max: '17:00',
    hasSeconds: true,
    hourFormat: '24h',
    increment: 15,
    placeholder: 'x',
    size: 'sm',
    hasClear: true,
    isLoading: true,
    isDisabled: true,
    disabledMessage: 'x',
    status: {type: 'warning'},
    statusVariant: 'detached',
    labelTooltip: 'x',
    description: 'x',
    isOptional: true,
    isLabelHidden: true,
    id: 't',
    isHidden: false,
  },
  {
    label: 'x',
    presentation: 'text-input',
    nativePicker: 'never',
    pickerStyle: 'wheels',
  },
];

export const rejected: TimeInputProps[] = [
  // prettier-ignore
  // @ts-expect-error TimeInput has no calendar
  {label: 'x', calendar: 'gregory'},
  // prettier-ignore
  // @ts-expect-error label is required
  {value: '14:30', onChange},
  // prettier-ignore
  // @ts-expect-error hourFormat is closed
  {label: 'x', hourFormat: '12'},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', changeAction: async (_value: string) => undefined},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', width: '100%'},
  // prettier-ignore
  // @ts-expect-error onChange gets a string
  {label: 'x', onChange: (_value: number) => undefined},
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

export const handle = React.createElement(TimeInput, {
  label: 'x',
  ref: React.createRef<InputHandle>(),
});
