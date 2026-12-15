// Copyright (c) Meta Platforms, Inc. and affiliates.

import packages from '../platform-packages.json';
import linkNames from '../capabilityLinkNames.json';

/** The navigation hosts' native names and the capability hint (re-exported from `/host`). */
export const STACK_HOST_NAME = 'AstryxStackHost';
export const STACK_SCREEN_NAME = 'AstryxStackScreen';
export const TABS_HOST_NAME = 'AstryxTabsHost';
export const TAB_SCREEN_NAME = 'AstryxTabScreen';
export const TAB_ACCESSORY_NAME = 'AstryxTabAccessory';
export const HEADER_SLOT_NAME = 'AstryxHeaderSlot';

/**
 * What an app adds to link the capability (the navigators' error message names it), built from the names the config
 * plugin writes (src/platform-packages.json, src/capabilityLinkNames.json: one source; renames happen there).
 */
export const NAVIGATION_CAPABILITY_HINT = `the platform's \`navigation\` capability is not linked in this build. Add "navigation" to the platform plugin's capabilities in the app config (["${packages.core}", {"capabilities": ["navigation"]}]; iOS: ${linkNames.podfileHelper}([..., 'navigation']) in the Podfile; Android: ${linkNames.gradleProperty}=...,navigation) and rebuild the native app, or use render="drawn" tabs`;
