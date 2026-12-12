// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Drawer/DrawerHeader.doc.mjs) with this library's additions (./DrawerHeader.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides:
//   onOpenChange (doc type replaced by `(isOpen: boolean) => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** DrawerHeader core contract: shared by iOS and Android. */
export interface DrawerHeaderCoreProps extends AstryxSharedBaseProps {
  /** Drawer title, rendered as an h2. Keep it inline and non-interactive. It does not name the drawer; pass Drawer a label. */
  title: React.ReactNode;
  /** Subtitle below the title. Accepts inline content such as a Link; avoid block elements. */
  subtitle?: React.ReactNode;
  /** Close button callback, called with false (no button if omitted). Pass the Drawer's own onOpenChange. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Content before the title (e.g., a back button). */
  startContent?: React.ReactNode;
  /** Content after the title, before the close button. */
  endContent?: React.ReactNode;
  /** Selects compensation axes for the end-content slot. Omit to preserve automatic close-action compensation. */
  endContentEdgeCompensation?: 'inline' | 'block' | 'all';
  /** Adds a border at the bottom edge. Defaults to the parent Layout's defaultHasDividers. */
  hasDivider?: boolean;
}

export const DRAWER_HEADER_CONTRACT: ContractData = {
  name: 'DrawerHeader',
  baseTarget: 'root',
  core: {
    title: {kind: 'content', required: true},
    subtitle: {kind: 'content', required: false},
    onOpenChange: {kind: 'fn', required: false},
    startContent: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
    endContentEdgeCompensation: {
      kind: 'enum',
      required: false,
      values: ['inline', 'block', 'all'],
    },
    hasDivider: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: ['onOpenChange'],
};
