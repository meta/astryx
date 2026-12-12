// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SegmentedControl (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {SegmentedControlProps} from './SegmentedControl';

const onChange = (_value: string) => undefined;

export const accepted: SegmentedControlProps[] = [
  {label: 'View', value: 'a', onChange, children: null},
  {
    label: 'x',
    value: 'a',
    onChange,
    children: null,
    size: 'lg',
    layout: 'fill',
    isDisabled: true,
    disabledMessage: 'x',
    id: 's',
    isHidden: false,
  },
];

export const rejected: SegmentedControlProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required (the group's name)
  {value: 'a', onChange, children: null},
  // prettier-ignore
  // @ts-expect-error onChange is required (controlled only)
  {label: 'x', value: 'a', children: null},
  // prettier-ignore
  // @ts-expect-error onChange gets the value, never an event
  {label: 'x', value: 'a', onChange: (_event: {nativeEvent: unknown}) => undefined, children: null},
  // prettier-ignore
  // @ts-expect-error size is sm | md | lg
  {label: 'x', value: 'a', onChange, children: null, size: 'xl'},
  // prettier-ignore
  // @ts-expect-error layout is hug | fill
  {label: 'x', value: 'a', onChange, children: null, layout: 'stretch'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', value: 'a', onChange, children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: 'a', onChange, children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', value: 'a', onChange, children: null, className: 'x'},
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
