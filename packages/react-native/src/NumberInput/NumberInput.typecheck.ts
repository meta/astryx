// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for NumberInput (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import {NumberInput, type NumberInputProps} from './NumberInput';

const onChange = (_value: number) => undefined;

export const accepted: NumberInputProps[] = [
  {label: 'Qty', value: 1, onChange},
  {
    label: 'Size',
    value: 2.5,
    onChange,
    min: 0,
    max: 10,
    step: 0.5,
    units: 'GB',
    isIntegerOnly: false,
    size: 'lg',
    startIcon: 'search',
    labelIcon: 'info',
    status: {type: 'error', message: 'x'},
    statusVariant: 'tooltip',
    onEnter: () => undefined,
    isReadOnly: true,
    disabledMessage: 'x',
    id: 'n',
    isHidden: false,
  },
];

export const rejected: NumberInputProps[] = [
  // prettier-ignore
  // @ts-expect-error onChange is required (core marks the pair required)
  {label: 'x', value: 1},
  // prettier-ignore
  // @ts-expect-error value is a number
  {label: 'x', value: '1', onChange},
  // prettier-ignore
  // @ts-expect-error onChange gets a number
  {label: 'x', value: 1, onChange: (_value: string) => undefined},
  // prettier-ignore
  // @ts-expect-error hasClear is web-only (clearing reports null)
  {label: 'x', value: 1, onChange, hasClear: true},
  // prettier-ignore
  // @ts-expect-error hasNumberSteppers is a boolean
  {label: 'x', value: 1, onChange, hasNumberSteppers: 'yes'},
  // prettier-ignore
  // @ts-expect-error isWheelEnabled is web-only
  {label: 'x', value: 1, onChange, isWheelEnabled: false},
  // prettier-ignore
  // @ts-expect-error formatValue is web-only (returns a value)
  {label: 'x', value: 1, onChange, formatValue: (value: number) => String(value)},
  // prettier-ignore
  // @ts-expect-error onFocus is web-only (DOM event)
  {label: 'x', value: 1, onChange, onFocus: () => undefined},
  // prettier-ignore
  // @ts-expect-error width is a number of dp (no CSS length)
  {label: 'x', value: 1, onChange, width: '100%'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: 1, onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', value: 1, onChange, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', value: 1, onChange, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: 1, onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: 1, onChange, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: 1, onChange, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error touch-keyboard props are not offered on NumberInput (its keyboard follows min and isIntegerOnly)
  {label: 'x', value: 1, onChange, inputMode: 'numeric'},
];

export const handle = React.createElement(NumberInput, {
  label: 'x',
  value: 1,
  onChange,
  ref: React.createRef<InputHandle>(),
});
