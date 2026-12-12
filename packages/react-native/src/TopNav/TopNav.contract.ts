// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TopNav/TopNav.doc.mjs) with this library's additions (./TopNav.additions.ts).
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

/** TopNav core contract: shared by iOS and Android. */
export interface TopNavCoreProps extends AstryxSharedBaseProps {
  /** Heading slot content (logo, brand): positioned at the left edge of the nav bar. */
  heading?: React.ReactNode;
  /** Start content slot for navigation items or breadcrumbs: positioned after the heading, left-aligned. */
  startContent?: React.ReactNode;
  /** Alias for startContent. Prefer startContent when composing with heading, centerContent, or endContent; children keeps the common React nav-item pattern from silently dropping items. */
  children?: React.ReactNode;
  /** Center content slot (tabs, search bar, primary navigation): when provided, switches the layout to three regions that keep it at the middle of the bar while they fit one row; the bar wraps when they do not. */
  centerContent?: React.ReactNode;
  /** End content slot for search, icons, or user profile: positioned at the right edge. */
  endContent?: React.ReactNode;
  /** Accessible label for the navigation landmark, applied as aria-label on the <nav> element. */
  label?: string;
}

export const TOP_NAV_CONTRACT: ContractData = {
  name: 'TopNav',
  baseTarget: 'root',
  core: {
    heading: {kind: 'content', required: false},
    startContent: {kind: 'content', required: false},
    children: {kind: 'content', required: false},
    centerContent: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
    label: {kind: 'string', required: false, default: 'Top navigation'},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
