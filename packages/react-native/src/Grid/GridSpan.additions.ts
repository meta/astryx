// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for GridSpan (rn-library.md section 4; authored by A §1.2: upstream has no components/GridSpan.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'GridSpan',
  baseTarget: 'container',
  doc: {file: 'Grid/GridSpan'},
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  /** Core's `number | 'full'` mixes kinds and would be web-only; the numeric arm is kept, `'full'` is a gap. */
  typeOverrides: {columns: 'number'},
};
