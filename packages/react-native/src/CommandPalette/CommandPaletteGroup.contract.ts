// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CommandPalette/CommandPaletteGroup.doc.mjs) with this library's additions (./CommandPaletteGroup.additions.ts).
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

/** CommandPaletteGroup core contract: shared by iOS and Android. */
export interface CommandPaletteGroupCoreProps extends AstryxSharedBaseProps {
  /** Group heading text. */
  heading: string;
  /** CommandPaletteItem children. */
  children: React.ReactNode;
}

export const COMMAND_PALETTE_GROUP_CONTRACT: ContractData = {
  name: 'CommandPaletteGroup',
  baseTarget: 'root',
  core: {
    heading: {kind: 'string', required: true},
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
