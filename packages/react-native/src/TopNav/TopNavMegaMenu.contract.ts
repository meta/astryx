// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TopNav/TopNavMegaMenu.doc.mjs) with this library's additions (./TopNavMegaMenu.additions.ts).
// Written against core 0.7.17.
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** TopNavMegaMenu core contract: shared by iOS and Android. */
export interface TopNavMegaMenuCoreProps extends AstryxSharedBaseProps {
  /** Visible label for the trigger button. */
  label: string;
  /** Menu items slot: typically TopNavMegaMenuItem components, but accepts any ReactNode. */
  items?: React.ReactNode;
  /** Featured content slot: rendered in the right panel on desktop, below items in the mobile drawer. */
  featured?: React.ReactNode;
  /** Delay in milliseconds before showing the menu on hover. */
  delay?: number;
  /** Delay in milliseconds before hiding the menu after the mouse leaves. */
  hideDelay?: number;
  /** Callback fired when the mega menu opens or closes. Useful for coordinating wrapper styles. */
  onOpenChange?: (isOpen: boolean) => void;
}

export const TOP_NAV_MEGA_MENU_CONTRACT: ContractData = {
  name: 'TopNavMegaMenu',
  baseTarget: 'trigger',
  core: {
    label: {kind: 'string', required: true},
    items: {kind: 'content', required: false},
    featured: {kind: 'content', required: false},
    delay: {kind: 'number', required: false, default: 150},
    hideDelay: {kind: 'number', required: false, default: 250},
    onOpenChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
