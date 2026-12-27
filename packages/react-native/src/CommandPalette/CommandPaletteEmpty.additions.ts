// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CommandPaletteEmpty (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CommandPaletteEmpty.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CommandPaletteEmpty',
  doc: {file: 'CommandPalette/CommandPaletteEmpty'},
  /** The empty-state region (a polite live region). */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the empty state's message, as on the web"},
};
