// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TableFooter (rn-library.md section 4; authored by A §1.2: upstream has no components/TableFooter.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TableFooter',
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: 'the summary rows, as on the web'},
};
