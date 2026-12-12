// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Layout (rn-library.md section 4; authored by A §1.2: upstream has no components/Layout.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Layout',
  baseTarget: 'container',
  slots: {
    content: 'content',
    header: 'content',
    footer: 'content',
    start: 'content',
    end: 'content',
  },
};
