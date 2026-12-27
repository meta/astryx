// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SearchInput (rn-library.md section 4). No runtime.
import type {SearchInputProps} from './SearchInput';

export const accepted: SearchInputProps[] = [
  {label: 'Search places', value: ''},
  {
    label: 'Search',
    value: 'pier',
    onChange: (_value: string) => undefined,
    placeholder: 'Search Maps',
    onEnter: () => undefined,
    onFocus: () => undefined,
    onBlur: () => undefined,
    onCancel: () => undefined,
    cancelLabel: 'Done',
    hasCancel: true,
    hasPersistentCancel: true,
    endContent: null,
    isDisabled: false,
    hasAutoFocus: true,
    presentation: 'native',
    id: 'search',
    isHidden: false,
  },
];

export const rejected: SearchInputProps[] = [
  // prettier-ignore
  // @ts-expect-error label (the field's name) is required
  {value: ''},
  // prettier-ignore
  // @ts-expect-error value is controlled and required
  {label: 'Search'},
  // prettier-ignore
  // @ts-expect-error onChange takes the new query, not an event
  {label: 'Search', value: '', onChange: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error onChangeText is React Native's name; core's is onChange
  {label: 'Search', value: '', onChangeText: () => undefined},
  // prettier-ignore
  // @ts-expect-error trailing is SearchField's old name; SearchInput's slot is endContent
  {label: 'Search', value: '', trailing: null},
  // prettier-ignore
  // @ts-expect-error presentation is default or native
  {label: 'Search', value: '', presentation: 'adaptive-native'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'Search', value: '', style: {}},
];
