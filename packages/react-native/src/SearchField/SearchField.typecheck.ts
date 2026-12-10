// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SearchField (rn-library.md section 4). No runtime.
import type {SearchFieldProps} from './SearchField';

export const accepted: SearchFieldProps[] = [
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
    trailing: null,
    isDisabled: false,
    hasAutoFocus: true,
    hasPersistentCancel: true,
    autoCapitalize: 'words',
    cancelLabel: 'Done',
    id: 'search',
    isHidden: false,
  },
];

export const rejected: SearchFieldProps[] = [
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
  // @ts-expect-error style is not a prop
  {label: 'Search', value: '', style: {}},
  // prettier-ignore
  // @ts-expect-error autoCapitalize takes the TextInput's four values
  {label: 'Search', value: '', autoCapitalize: 'all'},
];
