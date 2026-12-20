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
 * What the navigators' error message says when the hosts are missing. They are part of core (every app links them),
 * so a binary without them predates the installed package: the fix is a native rebuild; a package older than core's
 * fold links them with the capability line, built from the names the config plugin writes (src/platform-packages.json,
 * src/capabilityLinkNames.json: one source; renames happen there).
 */
export const NAVIGATION_CAPABILITY_HINT = `the platform's \`navigation\` capability is not linked in this build. Its hosts are part of core, so the app's native code predates the installed package: reinstall the native dependencies (pod install; a Gradle sync) and rebuild the native app (a package older than this one links them with "navigation" in the platform plugin's capabilities: ["${packages.core}", {"capabilities": ["navigation"]}]; iOS: ${linkNames.podfileHelper}([..., 'navigation']) in the Podfile; Android: ${linkNames.gradleProperty}=...,navigation), or use render="drawn" tabs`;
