// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CommandPalette/CommandPaletteFooter.doc.mjs) with this library's additions (./CommandPaletteFooter.additions.ts).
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

/** CommandPaletteFooter core contract: shared by iOS and Android. */
export interface CommandPaletteFooterCoreProps extends AstryxSharedBaseProps {
  /** Custom footer content. When omitted, renders default keyboard hints via Kbd. */
  children?: React.ReactNode;
}

export const COMMAND_PALETTE_FOOTER_CONTRACT: ContractData = {
  name: 'CommandPaletteFooter',
  baseTarget: 'root',
  core: {children: {kind: 'content', required: false}},
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
