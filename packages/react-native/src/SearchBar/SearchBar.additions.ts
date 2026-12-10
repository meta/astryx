// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SearchBar (rn-library.md section 4). LIBRARY ADDITION: core has
// no bar search field; the contract beside it is hand-written from core TextInput's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SearchBar',
  doc: null,
  contractFrom: 'packages/core/src/TextInput/TextInput.doc.mjs',
  /** The bar's root; `<id>-field` (starter or input) and `<id>-circle` (collapsed) are its press targets. */
  baseTarget: 'root',
  callbacks: [
    'onClick',
    'onChange',
    'onSubmit',
    'onFocus',
    'onBlur',
    'onCancel',
  ],
};
