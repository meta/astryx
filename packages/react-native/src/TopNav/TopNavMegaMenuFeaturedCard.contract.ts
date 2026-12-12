// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TopNav/TopNavMegaMenuFeaturedCard.doc.mjs) with this library's additions (./TopNavMegaMenuFeaturedCard.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** TopNavMegaMenuFeaturedCard core contract: shared by iOS and Android. */
export interface TopNavMegaMenuFeaturedCardCoreProps extends AstryxSharedBaseProps {
  /** Card title. */
  title: string;
  /** Description text below the title. */
  description?: string;
  /** Optional image URL displayed above the body. */
  image?: string;
  /** Alt text for the image. When omitted, the image is explicitly decorative (alt="", role="presentation", aria-hidden), usually correct since the card already has a visible title. Provide it only when the image conveys information beyond the title and description. */
  imageAlt?: string;
  /** CTA link text. */
  linkLabel?: string;
  /** CTA link URL. */
  linkHref?: string;
  /** Custom content rendered below the standard body. */
  children?: React.ReactNode;
}

export const TOP_NAV_MEGA_MENU_FEATURED_CARD_CONTRACT: ContractData = {
  name: 'TopNavMegaMenuFeaturedCard',
  baseTarget: 'root',
  core: {
    title: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    image: {kind: 'string', required: false},
    imageAlt: {kind: 'string', required: false},
    linkLabel: {kind: 'string', required: false},
    linkHref: {kind: 'string', required: false},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
