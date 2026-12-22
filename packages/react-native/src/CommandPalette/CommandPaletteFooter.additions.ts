// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CommandPaletteFooter (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CommandPaletteFooter.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CommandPaletteFooter',
  doc: {file: 'CommandPalette/CommandPaletteFooter'},
  /** The footer region. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the footer's custom content, as on the web"},
};
