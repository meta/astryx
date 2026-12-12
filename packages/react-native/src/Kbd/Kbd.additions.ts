// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Kbd (rn-library.md section 4; authored by A §1.2: upstream has no components/Kbd.ts). `keys`
// is a portable string; the styling inputs drop automatically. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Kbd',
  baseTarget: 'root',
};
