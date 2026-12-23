// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for AppHeader (rn-library.md section 4). LIBRARY ADDITION: core has no
// screen header; the contract beside it is hand-written from core TopNav's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'AppHeader',
  doc: null,
  contractFrom: 'packages/core/src/TopNav/TopNav.doc.mjs',
  /** The header's root; `id` derives `<id>-title`, `<id>-large-title`, `<id>-leading`, `<id>-trailing`, `<id>-search` (the SearchBar), `<id>-bar-search` (the bar's circle). */
  baseTarget: 'root',
  slots: {mark: 'content'},
  callbacks: ['onHeightChange'],
};
