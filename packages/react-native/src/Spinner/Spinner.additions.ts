// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Spinner (rn-library.md section 4; authored by A §1.2: upstream has no components/Spinner.ts).
// `label` is visible words under the ring, so a text slot. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Spinner',
  baseTarget: 'root',
  slots: {label: 'text'},
};
