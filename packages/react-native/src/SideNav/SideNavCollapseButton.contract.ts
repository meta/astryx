// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/SideNav/SideNavCollapseButton.doc.mjs) with this library's additions (./SideNavCollapseButton.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   handleRef (deprecated imperative handle; refs are not forwarded (DECISIONS A6), pass collapsible instead)
// diverges from upstream: none
// type overrides:
//   collapsible (doc type replaced by `{isCollapsed: boolean; onCollapsedChange: (isCollapsed: boolean) => void}`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** SideNavCollapseButton core contract: shared by iOS and Android. */
export interface SideNavCollapseButtonCoreProps extends AstryxSharedBaseProps {
  /** The same controlled collapsible config passed to SideNav, with all its keys. Only needed when the button is rendered outside the sidenav, where collapse context cannot reach it. */
  collapsible?: {
    isCollapsed: boolean;
    onCollapsedChange: (arg0: boolean) => void;
  };
  /** Custom button label. When provided, renders as a text button with chevron. When omitted, renders icon-only. */
  label?: string;
  /** Button size. Defaults to the size its container cascades ('sm' inside a SideNav footer) and to 'md' with no container. Set it when the button sits outside a sized container and has to match its neighbours. */
  size?: 'sm' | 'md' | 'lg';
  /** Custom button content. Overrides the default chevron icon and label. */
  children?: React.ReactNode;
}

export const SIDE_NAV_COLLAPSE_BUTTON_CONTRACT: ContractData = {
  name: 'SideNavCollapseButton',
  baseTarget: 'root',
  core: {
    collapsible: {kind: 'record', required: false},
    label: {kind: 'string', required: false},
    size: {kind: 'enum', required: false, values: ['sm', 'md', 'lg']},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['handleRef'],
  divergesFromUpstream: [],
  typeOverrides: ['collapsible'],
};
