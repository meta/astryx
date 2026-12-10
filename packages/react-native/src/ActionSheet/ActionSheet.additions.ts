// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ActionSheet (rn-library.md section 4). LIBRARY ADDITION: core has no action sheet; the contract beside it is hand-written from core
// AlertDialog's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ActionSheet',
  doc: null,
  contractFrom: 'packages/core/src/AlertDialog/AlertDialog.doc.mjs',
  /** The drawn surface (the hugging sheet, or the dialog); `id` derives `<id>-action-<n>` and `<id>-cancel`. */
  baseTarget: 'container',
};
