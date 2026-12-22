// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TableBody (rn-library.md section 4; authored by A §1.2: upstream has no components/TableBody.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TableBody',
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: 'the body rows, as on the web'},
};
