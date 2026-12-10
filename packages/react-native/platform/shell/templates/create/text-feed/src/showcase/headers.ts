// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {StackOptions} from '../nav';
/**
 * Showcase header presets, shared by every app's native stacks (merged over the navigation tier's `nav.stack`).
 *
 * - `INLINE_ROOT_HEADER`: a tab root whose title stays compact (the Text feed's Home with its feed switch, the profile tab
 *   roots of Photo feed and Text feed): an inline title, never a large title. A large title over a feed stayed fixed while
 *   the feed scrolled under it (the native bar did not track the feed's list on the iOS 27 simulator, Release). The feed
 *   homes of Photo feed and Social feed hide the native header for `FeedWordmarkBar` instead (a wordmark that scrolls
 *   away, as social apps do).
 * - `PUSHED_HEADER`: a pushed detail page (profile, post, tag, group …) takes an inline title and a minimal back button
 *   (the chevron alone, iOS 26 convention), so the previous page's title never appears as a back label or slides
 *   across the page during the interactive back swipe.
 *
 * Exploration code, not a support claim.
 */

export const INLINE_ROOT_HEADER = {
  headerLargeTitleEnabled: false,
} as const satisfies StackOptions;

export const PUSHED_HEADER = {
  headerLargeTitleEnabled: false,
  headerBackButtonDisplayMode: 'minimal',
} as const satisfies StackOptions;
