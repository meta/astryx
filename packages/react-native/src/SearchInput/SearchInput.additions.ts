// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SearchInput (rn-library.md section 4). LIBRARY ADDITION: core's search input is TextInput
// `type="search"`, which keeps the text field's look; this phone search field's contract is hand-written from core
// TextInput's names.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SearchInput',
  doc: null,
  contractFrom: 'packages/core/src/TextInput/TextInput.doc.mjs',
  /** The React Native TextInput (the native search field with `presentation` native); `id`/`isHidden` land on it. */
  baseTarget: 'control',
  handle: 'InputHandle',
  slots: {label: 'text', endContent: 'content'},
  callbacks: ['onChange', 'onEnter', 'onFocus', 'onBlur', 'onCancel'],
  sameMeaning: {
    onFocus: 'focus gained, no event (TextInput’s library addition)',
    onBlur: 'focus lost, no event (TextInput’s library addition)',
  },
};
