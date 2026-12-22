// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for RadioListItem (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {RadioListItemProps} from './RadioListItem';

export const accepted: RadioListItemProps[] = [
  {label: 'Small', value: 's'},
  {
    label: 'x',
    value: 'x',
    description: 'x',
    align: 'start',
    isDisabled: true,
    startContent: null,
    endContent: null,
    id: 'i',
    isHidden: false,
  },
];

export const rejected: RadioListItemProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error label is plain words here (core's rich ReactNode label is web-only)
  {label: {rich: true}, value: 'x'},
  // prettier-ignore
  // @ts-expect-error align is center | start | first-line
  {label: 'x', value: 'x', align: 'end'},
  // prettier-ignore
  // @ts-expect-error aria-label is web-only
  {label: 'x', value: 'x', 'aria-label': 'x'},
  // prettier-ignore
  // @ts-expect-error a radio has no isChecked: the list owns the choice
  {label: 'x', value: 'x', isChecked: true},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: 'x', accessibilityLabel: 'x'},
];
