// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TopNav/TopNavItem.doc.mjs) with this library's additions (./TopNavItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   as (a web link element type (LinkProvider’s `component`); routing goes through LinkProvider’s opener)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** TopNavItem core contract: shared by iOS and Android. */
export interface TopNavItemCoreProps extends AstryxSharedBaseProps {
  /** Accessible label for the nav item. Rendered as visible text by default. When isIconOnly is true, used as aria-label instead. */
  label: string;
  /** Navigation target URL. */
  href?: string;
  /** Whether this nav item is currently selected. Sets aria-current="page" and applies highlighted styles. */
  isSelected?: boolean;
  /** Whether the nav item is disabled. Sets aria-disabled, drops href/target so the item cannot navigate, and prevents interaction. */
  isDisabled?: boolean;
  /** Renders the item as a square icon-only element. When true, label becomes the aria-label and visible text is hidden. Requires icon to be set. */
  isIconOnly?: boolean;
  /** Optional icon to display before the label. */
  icon?: IconName;
  /** Custom content to render instead of the label text. */
  children?: React.ReactNode;
}

export const TOP_NAV_ITEM_CONTRACT: ContractData = {
  name: 'TopNavItem',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    href: {kind: 'string', required: false},
    isSelected: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    isIconOnly: {kind: 'boolean', required: false, default: false},
    icon: {kind: 'icon', required: false},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['as'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
