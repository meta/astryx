// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CheckboxListItem (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {CheckboxListItemProps} from './CheckboxListItem';

export const accepted: CheckboxListItemProps[] = [
  {label: 'Email', value: 'email'},
  {
    label: 'All',
    isChecked: 'indeterminate',
    onCheck: (_checked: boolean) => undefined,
  },
  {
    label: 'x',
    value: 'x',
    description: 'x',
    endContent: null,
    align: 'first-line',
    isDisabled: true,
    isLoading: true,
    isChecked: true,
    id: 'i',
    isHidden: false,
  },
];

export const rejected: CheckboxListItemProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {value: 'x'},
  // prettier-ignore
  // @ts-expect-error label is plain words here (core's rich ReactNode label is web-only)
  {label: {rich: true}},
  // prettier-ignore
  // @ts-expect-error isChecked is true, false or 'indeterminate'
  {label: 'x', isChecked: 'mixed'},
  // prettier-ignore
  // @ts-expect-error onCheck gets the checked boolean
  {label: 'x', onCheck: (_value: string) => undefined},
  // prettier-ignore
  // @ts-expect-error align is center | start | first-line
  {label: 'x', align: 'end'},
  // prettier-ignore
  // @ts-expect-error aria-label is web-only
  {label: 'x', 'aria-label': 'x'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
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
