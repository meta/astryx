// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DropdownMenuCheckboxItem (rn-library.md section 4). No runtime.

import type {DropdownMenuCheckboxItemProps} from './DropdownMenuCheckboxItem';

export const accepted: DropdownMenuCheckboxItemProps[] = [
  {},
  {
    label: 'Grid',
    description: 'd',
    icon: 'check',
    value: true,
    onChange: (checked: boolean) => checked,
    isDisabled: false,
    hasCloseOnSelect: true,
    endContent: null,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: DropdownMenuCheckboxItemProps[] = [
  // prettier-ignore
  // @ts-expect-error value is a boolean
  {value: 'yes'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {ref: null},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
