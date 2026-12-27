// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TextInput, android view (rn-library.md section 4): core props + the touch-keyboard props. No runtime.
import type {TextInputProps} from './TextInput.android';

export const accepted: TextInputProps[] = [
  {
    label: 'Code',
    value: '',
    enterKeyHint: 'go',
    inputMode: 'numeric',
    autoCapitalize: 'none',
    hasAutoCorrect: false,
    hasSpellCheck: false,
  },
  {
    label: 'Search',
    value: '',
    enterKeyHint: 'search',
    inputMode: 'search',
    autoCapitalize: 'words',
  },
];

export const rejected: TextInputProps[] = [
  // prettier-ignore
  // @ts-expect-error enterKeyHint is a closed set
  {label: 'x', value: '', enterKeyHint: 'return'},
  // prettier-ignore
  // @ts-expect-error autoCapitalize: the web's 'off'/'on' stay web-only
  {label: 'x', value: '', autoCapitalize: 'off'},
  // prettier-ignore
  // @ts-expect-error hasSpellCheck is a boolean
  {label: 'x', value: '', hasSpellCheck: 'yes'},
  // prettier-ignore
  // @ts-expect-error returnKeyType is RN's name, not the contract's
  {label: 'x', value: '', returnKeyType: 'go'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: '', style: {}},
];
