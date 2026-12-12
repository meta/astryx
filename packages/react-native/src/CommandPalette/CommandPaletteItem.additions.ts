// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CommandPaletteItem (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CommandPaletteItem.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CommandPaletteItem',
  doc: {file: 'CommandPalette/CommandPaletteItem'},
  /** The option row (one Pressable element). */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {
    children: "the option's non-interactive content, as on the web",
  },
};
