// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Vector (rn-library.md section 4). LIBRARY ADDITION: core has no drawing
// primitive; the contract beside it is hand-written.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Vector',
  doc: null,
  contractFrom: 'packages/core/src/Icon/Icon.doc.mjs',
  /** The drawing's view; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {label: 'text'},
  callbacks: [],
};
