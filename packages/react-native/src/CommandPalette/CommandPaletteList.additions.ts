// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CommandPaletteList (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CommandPaletteList.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CommandPaletteList',
  doc: {file: 'CommandPalette/CommandPaletteList'},
  /** The results scroller (a FlatList, or a View in flow inside an owner's ScrollView). */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {
    children: "the list's items, groups and empty state, as on the web",
  },
};
