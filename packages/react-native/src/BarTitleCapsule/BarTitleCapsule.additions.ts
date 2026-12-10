// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for BarTitleCapsule (rn-library.md section 4). LIBRARY ADDITION: core
// has no bar title capsule; the contract beside it is hand-written from core IconButton's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'BarTitleCapsule',
  doc: null,
  contractFrom: 'packages/core/src/IconButton/IconButton.doc.mjs',
  /** The root (with a press, the press target); `<id>-glass` the capsule's glass. */
  baseTarget: 'root',
  slots: {label: 'text', leading: 'content'},
  callbacks: ['onClick'],
};
