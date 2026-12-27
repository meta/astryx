// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TableSelectionToolbar (rn-library.md section 4; authored by A §1.2: upstream has no
// components/TableSelectionToolbar.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TableSelectionToolbar',
  /** The toolbar surface (role toolbar, named by `label`); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {startContent: 'content'},
  typeOverrides: {
    /** Core names `SectionVariant`, a string union no portable record can declare; Section's values, inlined. */
    variant: "'section' | 'transparent' | 'muted'",
  },
  types: {
    /**
     * Core's `TableSelectionState` (its source is not vendored), as the doc describes it: selectedKeys,
     * selectedCount, hasSelection and clearSelection. Keys are strings here.
     */
    TableSelectionState: {
      selectedKeys: {type: {kind: 'array', of: {kind: 'string'}}},
      selectedCount: {type: {kind: 'number'}},
      hasSelection: {type: {kind: 'boolean'}},
      clearSelection: {type: {kind: 'fn', args: []}},
    },
  },
};
