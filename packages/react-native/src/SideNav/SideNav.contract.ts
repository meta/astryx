// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/SideNav/SideNav.doc.mjs) with this library's additions (./SideNav.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   resizable (a pointer drag handle with localStorage persistence; the width follows the container on a phone)
//   handleRef (deprecated imperative handle; refs are not forwarded (DECISIONS A6), hand both the same collapsible config instead)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides:
//   collapsible (doc type replaced by `{ defaultIsCollapsed?: boolean; isCollapsed?: boolean; onCollapsedChange?: (isCollapsed: boolean) => void; hasButton?: boolean; buttonLabel?: string }`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** SideNav core contract: shared by iOS and Android. */
export interface SideNavCoreProps extends AstryxSharedBaseProps {
  /** Header area (typically SideNavHeading). Sticky. */
  header?: React.ReactNode;
  /** Content below the header, e.g., a create button. */
  topContent?: React.ReactNode;
  /** Navigation sections and items. Scrollable. */
  children?: React.ReactNode;
  /** Footer area above the icon bar. */
  footer?: React.ReactNode;
  /** Footer icon bar. The row cascades a 'sm' size to the interactive children it contains, so its icons and the built-in collapse button come out one height; pass an explicit size on a child to opt out. */
  footerIcons?: React.ReactNode;
  /** Enables collapse behavior. true for uncontrolled with default toggle button, or an object for controlled mode and advanced config (defaultIsCollapsed, isCollapsed + onCollapsedChange, hasButton, buttonLabel). A controlled config can also be passed to a SideNavCollapseButton rendered outside this SideNav, so both share one state. */
  collapsible?: {
    defaultIsCollapsed?: boolean;
    isCollapsed?: boolean;
    onCollapsedChange?: (arg0: boolean) => void;
    hasButton?: boolean;
    buttonLabel?: string;
  };
}

export const SIDE_NAV_CONTRACT: ContractData = {
  name: 'SideNav',
  baseTarget: 'root',
  core: {
    header: {kind: 'content', required: false},
    topContent: {kind: 'content', required: false},
    children: {kind: 'content', required: false},
    footer: {kind: 'content', required: false},
    footerIcons: {kind: 'content', required: false},
    collapsible: {kind: 'record', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['resizable', 'handleRef', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: ['collapsible'],
};
