// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TypeaheadItem (rn-library.md section 4). No runtime.
import type {TypeaheadItemProps} from './TypeaheadItem';

const item = {id: '1', label: 'Ada Lovelace'};

export const accepted: TypeaheadItemProps[] = [
  {item},
  {
    item: {...item, auxiliaryData: {group: 'People', description: 'Engineer'}},
    icon: null,
    description: 'd',
    isDisabled: true,
    group: 'x',
    id: 'i',
    isHidden: false,
  },
];

export const rejected: TypeaheadItemProps[] = [
  // prettier-ignore
  // @ts-expect-error item is required
  {description: 'x'},
  // prettier-ignore
  // @ts-expect-error an item needs an id and a label
  {item: {label: 'x'}},
  // prettier-ignore
  // @ts-expect-error description takes words
  {item, description: 3},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {item, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop (the panel row is the press target)
  {item, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {item, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {item, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {item, xstyle: {}},
];
