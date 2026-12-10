// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for FloatingHeader (rn-library.md section 4). LIBRARY ADDITION: core has no
// collapsing floating header; the contract beside it is hand-written from core TopNav's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'FloatingHeader',
  doc: null,
  contractFrom: 'packages/core/src/TopNav/TopNav.doc.mjs',
  /** The header's root; `id` derives `<id>-title`, `<id>-search`, `<id>-action-<key>`. */
  baseTarget: 'root',
  slots: {leading: 'content'},
  callbacks: ['onHeightChange'],
};
