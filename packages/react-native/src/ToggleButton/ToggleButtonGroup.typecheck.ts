// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ToggleButtonGroup (rn-library.md section 4). No runtime.
import type {ToggleButtonGroupProps} from './ToggleButtonGroup';

const selections: Array<ReadonlyArray<string>> = [];
const onChange = (value: ReadonlyArray<string>): void => {
  selections.push(value);
};

export const accepted: ToggleButtonGroupProps[] = [
  {label: 'Align', value: ['start'], onChange, children: null},
  {
    label: 'Style',
    type: 'multiple',
    value: [],
    onChange,
    children: null,
    orientation: 'vertical',
    size: 'sm',
    isDisabled: true,
    id: 'g',
    isHidden: false,
  },
];

export const rejected: ToggleButtonGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error value and onChange are a required controlled pair
  {label: 'x', children: null},
  // prettier-ignore
  // @ts-expect-error value is the selected values as a list (type override), not a single string
  {label: 'x', value: 'start', onChange, children: null},
  // prettier-ignore
  // @ts-expect-error null is core's single-mode empty value; here an empty list
  {label: 'x', value: null, onChange, children: null},
  // prettier-ignore
  // @ts-expect-error type is a closed set
  {label: 'x', type: 'many', value: [], onChange, children: null},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', value: [], onChange, children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only
  {label: 'x', value: [], onChange, children: null, 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: [], onChange, children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: [], onChange, children: null, testID: 'x'},
];
