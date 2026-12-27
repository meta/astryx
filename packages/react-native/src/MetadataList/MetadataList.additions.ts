// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for MetadataList (rn-library.md section 4; authored by A §1.2: upstream has no
// components/MetadataList.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'MetadataList',
  /** The list View that holds the title, the items and the show more/less control; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {children: 'content', title: 'content'},
  sameMeaning: {children: "the list's MetadataListItem entries, as on the web"},
  typeOverrides: {
    /**
     * Core's `'multi' | 'single' | number` mixes kinds and would be web-only, leaving the list without a layout
     * choice (DECISIONS I2). The closed arm is kept; the numeric column count is listed in MetadataList's gaps.
     */
    columns: "'multi' | 'single'",
    /**
     * Core's `width?: number | string` mixes kinds, which would make the whole record web-only (I2). The width is a
     * number of dp here; CSS length strings are listed in MetadataList's gaps.
     */
    label: "{position?: 'start' | 'top'; width?: number}",
  },
};
