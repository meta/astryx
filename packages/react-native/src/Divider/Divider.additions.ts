// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Divider (rn-library.md section 4). The upstream object, packages/native/src/components/Divider.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged;
// nothing is added. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Divider',
  baseTarget: 'root',
  slots: {label: 'text'},
};
