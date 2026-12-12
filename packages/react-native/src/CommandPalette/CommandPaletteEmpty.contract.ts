// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CommandPalette/CommandPaletteEmpty.doc.mjs) with this library's additions (./CommandPaletteEmpty.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** CommandPaletteEmpty core contract: shared by iOS and Android. */
export interface CommandPaletteEmptyCoreProps extends AstryxSharedBaseProps {
  /** Message or content to display. */
  children: React.ReactNode;
}

export const COMMAND_PALETTE_EMPTY_CONTRACT: ContractData = {
  name: 'CommandPaletteEmpty',
  baseTarget: 'root',
  core: {children: {kind: 'content', required: true}},
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
