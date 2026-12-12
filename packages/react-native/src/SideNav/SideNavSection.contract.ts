// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/SideNav/SideNavSection.doc.mjs) with this library's additions (./SideNavSection.additions.ts).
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

/** SideNavSection core contract: shared by iOS and Android. */
export interface SideNavSectionCoreProps extends AstryxSharedBaseProps {
  /** Section title. */
  title: string;
  /** Section subtitle. */
  subtitle?: string;
  /** Section items. */
  children?: React.ReactNode;
  /** Right-side content in the section header. */
  endContent?: React.ReactNode;
  /** Visually hides the section header while keeping it accessible to screen readers. */
  isHeaderHidden?: boolean;
}

export const SIDE_NAV_SECTION_CONTRACT: ContractData = {
  name: 'SideNavSection',
  baseTarget: 'root',
  core: {
    title: {kind: 'string', required: true},
    subtitle: {kind: 'string', required: false},
    children: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
    isHeaderHidden: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
