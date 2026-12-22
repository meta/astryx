// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CheckboxInput (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {CheckboxInputProps} from './CheckboxInput';

const onChange = (_checked: boolean) => undefined;

export const accepted: CheckboxInputProps[] = [
  {label: 'Terms', value: true},
  {label: 'x', value: 'indeterminate', onChange},
  {
    label: 'x',
    value: false,
    onChange,
    size: 'sm',
    description: 'x',
    isLoading: true,
    isDisabled: true,
    disabledMessage: 'x',
    isReadOnly: true,
    isOptional: true,
    isRequired: false,
    labelIcon: 'info',
    status: {type: 'error', message: 'x'},
    isLabelHidden: false,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: CheckboxInputProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required (controlled only)
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error value is true, false or 'indeterminate'
  {label: 'x', value: 'mixed'},
  // prettier-ignore
  // @ts-expect-error onChange gets the checked boolean, never an event
  {label: 'x', value: true, onChange: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error size is sm | md
  {label: 'x', value: true, size: 'lg'},
  // prettier-ignore
  // @ts-expect-error a status message is required here (core types it so)
  {label: 'x', value: true, status: {type: 'error'}},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', value: true, changeAction: () => undefined},
  // prettier-ignore
  // @ts-expect-error htmlName is web-only
  {label: 'x', value: true, htmlName: 'x'},
  // prettier-ignore
  // @ts-expect-error onFocus is web-only (DOM event)
  {label: 'x', value: true, onFocus: () => undefined},
  // prettier-ignore
  // @ts-expect-error onBlur is web-only (DOM event)
  {label: 'x', value: true, onBlur: () => undefined},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value: true, width: 200},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {label: 'x', value: true, ref: null},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: true, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', value: true, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: true, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: true, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: true, accessibilityLabel: 'x'},
];
