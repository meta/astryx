// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for RadioList (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {RadioListProps} from './RadioList';

const onChange = (_value: string) => undefined;

export const accepted: RadioListProps[] = [
  {label: 'Size', value: 'm', onChange, children: null},
  {
    label: 'x',
    value: 'a',
    onChange,
    children: null,
    isLabelHidden: true,
    description: 'x',
    orientation: 'horizontal',
    isDisabled: true,
    disabledMessage: 'x',
    isRequired: true,
    isOptional: false,
    status: {type: 'error', message: 'x'},
    size: 'sm',
    labelTooltip: 'x',
    id: 'r',
    isHidden: false,
  },
];

export const rejected: RadioListProps[] = [
  // prettier-ignore
  // @ts-expect-error onChange is required (controlled only)
  {label: 'x', value: 'a', children: null},
  // prettier-ignore
  // @ts-expect-error value is one string
  {label: 'x', value: ['a'], onChange, children: null},
  // prettier-ignore
  // @ts-expect-error onChange gets the value, never an event
  {label: 'x', value: 'a', onChange: (_event: {nativeEvent: unknown}) => undefined, children: null},
  // prettier-ignore
  // @ts-expect-error orientation is vertical | horizontal
  {label: 'x', value: 'a', onChange, children: null, orientation: 'grid'},
  // prettier-ignore
  // @ts-expect-error size is sm | md
  {label: 'x', value: 'a', onChange, children: null, size: 'lg'},
  // prettier-ignore
  // @ts-expect-error htmlName is web-only
  {label: 'x', value: 'a', onChange, children: null, htmlName: 'x'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value: 'a', onChange, children: null, width: 100},
  // prettier-ignore
  // @ts-expect-error controlStyle is web-only
  {label: 'x', value: 'a', onChange, children: null, controlStyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: 'a', onChange, children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: 'a', onChange, children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: 'a', onChange, children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: 'a', onChange, children: null, accessibilityLabel: 'x'},
];
