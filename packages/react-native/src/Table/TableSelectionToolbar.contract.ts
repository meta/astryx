// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Table/TableSelectionToolbar.doc.mjs) with this library's additions (./TableSelectionToolbar.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   renderSelectionLabel (render function; it returns web UI)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides:
//   variant (doc type replaced by `'section' | 'transparent' | 'muted'`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface TableSelectionState {
  selectedKeys: ReadonlyArray<string>;
  selectedCount: number;
  hasSelection: boolean;
  clearSelection: () => void;
}

/** TableSelectionToolbar core contract: shared by iOS and Android. */
export interface TableSelectionToolbarCoreProps extends AstryxSharedBaseProps {
  /** Shared selection state: selectedKeys, selectedCount, hasSelection, and clearSelection. Usually useTableSelectionState returns it; an app that keeps its own selection builds it. */
  selection: TableSelectionState;
  /** Product-owned action controls aligned to the logical start. Child controls inherit the toolbar size. */
  startContent?: React.ReactNode;
  /** Accessible name for the action surface. */
  label?: string;
  /** Visible label for the command that clears the complete controlled selection. */
  clearLabel?: string;
  /** Toolbar size. Cascades to product action controls and the clear action. */
  size?: 'sm' | 'md' | 'lg';
  /** Toolbar surface variant. */
  variant?: 'section' | 'transparent' | 'muted';
}

export const TABLE_SELECTION_TOOLBAR_CONTRACT: ContractData = {
  name: 'TableSelectionToolbar',
  baseTarget: 'root',
  core: {
    selection: {kind: 'named', required: true},
    startContent: {kind: 'content', required: false},
    label: {kind: 'string', required: false},
    clearLabel: {kind: 'string', required: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'sm',
    },
    variant: {
      kind: 'enum',
      required: false,
      values: ['section', 'transparent', 'muted'],
      default: 'muted',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['renderSelectionLabel', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: ['variant'],
};
