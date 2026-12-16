// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TopNav/TopNavMegaMenuItem.doc.mjs) with this library's additions (./TopNavMegaMenuItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   hasCloseOnSelect (new in core 0.7.17; not offered here yet)
//   as (a web link element type (LinkProvider’s `component`); routing goes through LinkProvider’s opener)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// library additions (core does not document them; offered on iOS and Android): onPress
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** TopNavMegaMenuItem core contract: shared by iOS and Android. */
export interface TopNavMegaMenuItemCoreProps extends AstryxSharedBaseProps {
  /** Display title for the menu item. */
  title: string;
  /** Optional description text displayed below the title. */
  description?: string;
  /** Optional icon element displayed to the left. */
  icon?: IconName;
  /** URL to navigate to when clicked. */
  href?: string;
  /** Callback when item is clicked. */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

export const TOP_NAV_MEGA_MENU_ITEM_CONTRACT: ContractData = {
  name: 'TopNavMegaMenuItem',
  baseTarget: 'root',
  core: {
    title: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    icon: {kind: 'icon', required: false},
    href: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['hasCloseOnSelect', 'as'],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
