// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DropdownMenuRadioItem (rn-library.md section 4). No runtime.

import type {DropdownMenuRadioItemProps} from './DropdownMenuRadioItem';

export const accepted: DropdownMenuRadioItemProps[] = [
  {value: 'a', label: 'A'},
  {
    value: 'a',
    label: 'A',
    description: 'd',
    icon: 'check',
    isDisabled: true,
    endContent: null,
    id: 'r',
    isHidden: false,
  },
];

export const rejected: DropdownMenuRadioItemProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required
  {label: 'A'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {value: 'a', label: 'A', ref: null},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {value: 'a', label: 'A', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {value: 'a', label: 'A', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {value: 'a', label: 'A', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {value: 'a', label: 'A', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {value: 'a', label: 'A', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {value: 'a', label: 'A', accessibilityLabel: 'x'},
];
