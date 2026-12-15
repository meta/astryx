// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CommandPalette/CommandPaletteItem.doc.mjs) with this library's additions (./CommandPaletteItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** CommandPaletteItem core contract: shared by iOS and Android. */
export interface CommandPaletteItemCoreProps extends AstryxSharedBaseProps {
  /** Unique value used for item identity, highlight lookup, and selection. */
  value: string;
  /** Non-interactive item content such as a label, icon, description, or keyboard shortcut. */
  children: React.ReactNode;
  /** Called after this item is activated by pointer. Keyboard selection in CommandPalette reports through CommandPalette onValueChange. */
  onSelect?: (value: string) => void;
  /** Whether this item is the active keyboard result. Derived from context when omitted inside CommandPalette. */
  isHighlighted?: boolean;
  /** Whether this item represents the selected value in picker mode. Derived from the CommandPalette value when omitted inside CommandPalette. */
  isSelected?: boolean;
  /** Whether the item is unavailable and suppresses pointer activation. */
  isDisabled?: boolean;
}

export const COMMAND_PALETTE_ITEM_CONTRACT: ContractData = {
  name: 'CommandPaletteItem',
  baseTarget: 'root',
  core: {
    value: {kind: 'string', required: true},
    children: {kind: 'content', required: true},
    onSelect: {kind: 'fn', required: false},
    isHighlighted: {kind: 'boolean', required: false, default: false},
    isSelected: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
