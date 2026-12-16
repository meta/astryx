// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TopNav/TopNavMenu.doc.mjs) with this library's additions (./TopNavMenu.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

export interface TopNavMenuItemData {
  /** Words of the row. */
  title: string;
  /** Supporting words below the title. */
  description?: string;
  /** Icon drawn before the words. */
  icon?: IconName;
  /** Destination; follows the shared navigation rule (a rejected destination stays visible and opens nothing). */
  href?: string;
}

/** TopNavMenu core contract: shared by iOS and Android. */
export interface TopNavMenuCoreProps extends AstryxSharedBaseProps {
  /** Visible label for the trigger button. */
  label: string;
  /** Menu items to display in the hover popover. Item href values follow the shared navigation rule described on Link; rejected destinations remain visible without navigation. Picking an item with the keyboard, a finger or a pen closes the menu and returns focus to the trigger (a mouse pick leaves it open); set the item's `hasCloseOnSelect` to false to keep the menu open for an action that reports its result on the item. */
  items: ReadonlyArray<TopNavMenuItemData>;
  /** Delay in milliseconds before showing the menu on hover. */
  delay?: number;
  /** Delay in milliseconds before hiding the menu after the mouse leaves. */
  hideDelay?: number;
}

export const TOP_NAV_MENU_CONTRACT: ContractData = {
  name: 'TopNavMenu',
  baseTarget: 'trigger',
  core: {
    label: {kind: 'string', required: true},
    items: {kind: 'array', required: true},
    delay: {kind: 'number', required: false, default: 150},
    hideDelay: {kind: 'number', required: false, default: 200},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
