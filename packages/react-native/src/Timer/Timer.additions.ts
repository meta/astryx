// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Timer (rn-library.md section 4; authored by A §1.2: upstream has no components/Timer.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Timer',
  /** The one Text element with the elapsed words; `id`/`isHidden` land on it. */
  baseTarget: 'root',
};
