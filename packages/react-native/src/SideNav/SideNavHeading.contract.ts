// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/SideNav/SideNavHeading.doc.mjs) with this library's additions (./SideNavHeading.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** SideNavHeading core contract: shared by iOS and Android. */
export interface SideNavHeadingCoreProps extends AstryxSharedBaseProps {
  /** Product/app name. */
  heading: string;
  /** Product/app icon. */
  icon?: React.ReactNode;
  /** Link for the heading. */
  headingHref?: string;
  /** Text above the heading. */
  superheading?: string;
  /** Link for the superheading. */
  superheadingHref?: string;
  /** Text below the heading. */
  subheading?: string;
  /** Link for the subheading. */
  subheadingHref?: string;
  /** Menu content rendered inside a popover. */
  menu?: React.ReactNode;
  /** Content rendered at the trailing edge of the heading row, between text and chevron. Useful for badges, status indicators, or compact action buttons. Hidden when collapsed. */
  headerEndContent?: React.ReactNode;
}

export const SIDE_NAV_HEADING_CONTRACT: ContractData = {
  name: 'SideNavHeading',
  baseTarget: 'root',
  core: {
    heading: {kind: 'string', required: true},
    icon: {kind: 'content', required: false},
    headingHref: {kind: 'string', required: false},
    superheading: {kind: 'string', required: false},
    superheadingHref: {kind: 'string', required: false},
    subheading: {kind: 'string', required: false},
    subheadingHref: {kind: 'string', required: false},
    menu: {kind: 'content', required: false},
    headerEndContent: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
