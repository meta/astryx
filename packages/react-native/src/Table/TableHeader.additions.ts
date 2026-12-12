// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TableHeader (rn-library.md section 4; authored by A §1.2: upstream has no components/TableHeader.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TableHeader',
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: 'the header rows, as on the web'},
};
