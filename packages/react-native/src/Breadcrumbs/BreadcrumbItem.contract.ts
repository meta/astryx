// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Breadcrumbs/BreadcrumbItem.doc.mjs) with this library's additions (./BreadcrumbItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   menu (menus on BreadcrumbItem stay off in v1 (DECISIONS A3): the options-or-elements union is not portable)
//   menuSize (only sizes the menu, which is off in v1 (DECISIONS A3))
//   as (web link component)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// library additions (core does not document them; offered on iOS and Android): onPress
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** BreadcrumbItem core contract: shared by iOS and Android. */
export interface BreadcrumbItemCoreProps extends AstryxSharedBaseProps {
  /** Label content for the breadcrumb item. */
  children: string;
  /** URL the breadcrumb links to; omit for non-navigable items. */
  href?: string;
  /** Click handler for the breadcrumb item. */
  onClick?: () => void;
  /** Marks this item as the current page, applying aria-current="page". When omitted, the last item is auto-detected if no item is explicitly current; pass false to opt out. */
  isCurrent?: boolean;
  /** Icon rendered before the item label. */
  startIcon?: IconName;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

export const BREADCRUMB_ITEM_CONTRACT: ContractData = {
  name: 'BreadcrumbItem',
  baseTarget: 'root',
  core: {
    children: {kind: 'string', required: true},
    href: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    isCurrent: {kind: 'boolean', required: false},
    startIcon: {kind: 'icon', required: false},
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['menu', 'menuSize', 'as'],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
