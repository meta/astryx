// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for BarButtonGroup (rn-library.md section 4). LIBRARY ADDITION: core
// has no bar button group; the contract beside it is hand-written from core ButtonGroup's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'BarButtonGroup',
  doc: null,
  contractFrom: 'packages/core/src/ButtonGroup/ButtonGroup.doc.mjs',
  /** The group's root; each button takes its item's `id`, a shared capsule `<id>-capsule-<n>`. */
  baseTarget: 'root',
};
