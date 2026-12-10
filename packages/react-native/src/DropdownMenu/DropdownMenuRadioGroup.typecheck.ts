// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DropdownMenuRadioGroup (rn-library.md section 4). No runtime.

import type {DropdownMenuRadioGroupProps} from './DropdownMenuRadioGroup';

export const accepted: DropdownMenuRadioGroupProps[] = [
  {
    value: 'a',
    onChange: (value: string) => value,
    label: 'Sort',
    children: null,
  },
  {
    value: '',
    onChange: () => undefined,
    label: 'Sort',
    children: null,
    hasCloseOnSelect: false,
    id: 'g',
    isHidden: true,
  },
];

export const rejected: DropdownMenuRadioGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {value: 'a', onChange: () => undefined, children: null},
  // prettier-ignore
  // @ts-expect-error value cannot be undefined (string in the portable contract)
  {value: undefined, onChange: () => undefined, label: 'x', children: null},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {value: 'a', onChange: () => undefined, label: 'x', children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {value: 'a', onChange: () => undefined, label: 'x', children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {value: 'a', onChange: () => undefined, label: 'x', children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {value: 'a', onChange: () => undefined, label: 'x', children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {value: 'a', onChange: () => undefined, label: 'x', children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {value: 'a', onChange: () => undefined, label: 'x', children: null, accessibilityLabel: 'x'},
];
