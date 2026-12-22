// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CheckboxList (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {CheckboxListProps} from './CheckboxList';

const onChange = (_values: ReadonlyArray<string>) => undefined;

export const accepted: CheckboxListProps[] = [
  {label: 'Channels', children: null},
  {
    label: 'x',
    children: null,
    value: ['a'],
    onChange,
    isLabelHidden: true,
    description: 'x',
    density: 'compact',
    hasDividers: true,
    isDisabled: true,
    disabledMessage: 'x',
    isReadOnly: true,
    status: {type: 'warning'},
    id: 'l',
    isHidden: false,
  },
];

export const rejected: CheckboxListProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required (the items)
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error value is a list of strings
  {label: 'x', children: null, value: 'a'},
  // prettier-ignore
  // @ts-expect-error onChange gets the values, never an event
  {label: 'x', children: null, onChange: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error density is compact | balanced | spacious
  {label: 'x', children: null, density: 'cozy'},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', children: null, changeAction: () => undefined},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', children: null, width: 200},
  // prettier-ignore
  // @ts-expect-error containerStyle is web-only
  {label: 'x', children: null, containerStyle: {}},
  // prettier-ignore
  // @ts-expect-error controlClassName is web-only
  {label: 'x', children: null, controlClassName: 'x'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', children: null, accessibilityLabel: 'x'},
];
