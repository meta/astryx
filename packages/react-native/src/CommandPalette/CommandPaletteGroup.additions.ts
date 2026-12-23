// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CommandPaletteGroup (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CommandPaletteGroup.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CommandPaletteGroup',
  doc: {file: 'CommandPalette/CommandPaletteGroup'},
  /** The group View that holds the heading and the items. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the group's CommandPaletteItem rows, as on the web"},
};
