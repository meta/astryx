// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TopNav/TopNavHeading.doc.mjs) with this library's additions (./TopNavHeading.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   as (a web link element type (LinkProvider’s `component`); routing goes through LinkProvider’s opener)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** TopNavHeading core contract: shared by iOS and Android. */
export interface TopNavHeadingCoreProps extends AstryxSharedBaseProps {
  /** Logo element to display before the heading text. Can be an image, NavIcon, or any ReactNode. */
  logo?: React.ReactNode;
  /** Product/app name displayed as the primary heading text. */
  heading?: string;
  /** Link for the heading text (e.g. product home). When no menu is present and this is the only href, the whole heading becomes one clickable link. */
  headingHref?: string;
  /** Text above the heading (e.g. suite name). Rendered in a smaller secondary style. */
  superheading?: string;
  /** Link for the superheading text (e.g. suite home). When provided alongside a menu, renders as an independent inline link. */
  superheadingHref?: string;
  /** Text below the heading (e.g. account context). Rendered in a smaller secondary style. */
  subheading?: string;
  /** Link for the subheading text. When provided alongside a menu, renders as an independent inline link. */
  subheadingHref?: string;
  /** Content rendered at the trailing edge of the heading row (e.g. a badge or status indicator). */
  headerEndContent?: React.ReactNode;
  /** Menu content shown in a popover dropdown. When provided, a chevron indicator appears automatically. Interaction boundary is determined by the presence of hrefs: no hrefs means the whole header is the trigger; with hrefs, links are independent and the chevron area is the trigger. */
  menu?: React.ReactNode;
}

export const TOP_NAV_HEADING_CONTRACT: ContractData = {
  name: 'TopNavHeading',
  baseTarget: 'root',
  core: {
    logo: {kind: 'content', required: false},
    heading: {kind: 'string', required: false},
    headingHref: {kind: 'string', required: false},
    superheading: {kind: 'string', required: false},
    superheadingHref: {kind: 'string', required: false},
    subheading: {kind: 'string', required: false},
    subheadingHref: {kind: 'string', required: false},
    headerEndContent: {kind: 'content', required: false},
    menu: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['as', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
