// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatComposerDrawer.doc.mjs) with this library's additions (./ChatComposerDrawer.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatComposerDrawer core contract: shared by iOS and Android. */
export interface ChatComposerDrawerCoreProps extends AstryxSharedBaseProps {
  /** Content to render inside the drawer: tokens, chips, previews, or any React elements. */
  children: React.ReactNode;
  /** Total item count shown in the collapsed badge. When provided, the drawer gains a collapse/expand toggle. */
  count?: number;
  /** Label shown next to the count in the default collapsed summary and used to name the expand/collapse action. */
  label?: string;
  /** Visual content for the complete Collapsed summary anatomy part. When count enables collapse, this replaces the default neutral Badge and label while the component retains disclosure behavior and accessible naming. */
  collapsedSummary?: React.ReactNode;
  /** Controlled collapsed state. Use with `onCollapsedChange` for external control. */
  isCollapsed?: boolean;
  /** Initial collapsed state for uncontrolled usage. */
  defaultIsCollapsed?: boolean;
  /** Callback fired when the user toggles the drawer. */
  onCollapsedChange?: (isCollapsed: boolean) => void;
}

export const CHAT_COMPOSER_DRAWER_CONTRACT: ContractData = {
  name: 'ChatComposerDrawer',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    count: {kind: 'number', required: false},
    label: {kind: 'string', required: false, default: 'Items'},
    collapsedSummary: {kind: 'content', required: false},
    isCollapsed: {kind: 'boolean', required: false},
    defaultIsCollapsed: {kind: 'boolean', required: false, default: false},
    onCollapsedChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
