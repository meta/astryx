// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TabList/TabMenu.doc.mjs) with this library's additions (./TabMenu.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface TabMenuOption {
  /** Tab value reported to TabList onChange when the option is chosen. */
  value: string;
  /** Words of the option; shown on the trigger while the option is selected. */
  label: string;
}

/** TabMenu core contract: shared by iOS and Android. */
export interface TabMenuCoreProps extends AstryxSharedBaseProps {
  /** Label for the trigger button (shown when no option is selected) and the dropdown heading divider. */
  label: string;
  /** Array of menu options rendered in the dropdown. */
  options: ReadonlyArray<TabMenuOption>;
}

export const TAB_MENU_CONTRACT: ContractData = {
  name: 'TabMenu',
  baseTarget: 'trigger',
  core: {
    label: {kind: 'string', required: true},
    options: {kind: 'array', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
