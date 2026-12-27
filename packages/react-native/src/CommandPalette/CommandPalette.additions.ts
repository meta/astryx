// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CommandPalette (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CommandPalette.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CommandPalette',
  /** The palette panel (the dialog, the sheet, or the inline frame): `id`/`isHidden` land on it. */
  baseTarget: 'container',
  slots: {
    input: 'content',
    footer: 'content',
    emptySearchText: 'content',
    emptyBootstrapText: 'content',
  },
  typeOverrides: {
    /** core's generic `SearchSource<T>`: the item type narrowed to SearchableItem (DECISIONS I2, src/internal/searchSource). */
    searchSource: 'SearchSource',
  },
  typeImports: {SearchSource: 'internal/searchSource'},
};
