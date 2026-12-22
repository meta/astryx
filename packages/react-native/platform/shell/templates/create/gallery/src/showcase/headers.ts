// Copyright (c) Meta Platforms, Inc. and affiliates.

import {inlineTitleOptions} from '../nav';
import type {StackOptions} from '../nav';
/**
 * Showcase header presets, shared by every app's native stacks (merged over the navigation tier's `nav.stack`).
 *
 * - `inlineRootHeader(title)`: a tab root whose title stays compact (the Text feed's Home with its feed switch, the profile tab
 *   roots of Photo feed and Text feed): an inline title, never a large title. A large title over a feed stayed fixed while
 *   the feed scrolled under it (the native bar did not track the feed's list on the iOS 27 simulator, Release). The feed
 *   homes of Photo feed and Social feed hide the native header for `FeedWordmarkBar` instead (a wordmark that scrolls
 *   away, as social apps do).
 * - `pushedHeader(title)`: a pushed detail page (profile, post, tag, group …) takes an inline title and a minimal back button
 *   (the chevron alone, iOS 26 convention), so the previous page's title never appears as a back label or slides
 *   across the page during the interactive back swipe.
 *
 * Both set the title through the composed header's small title (`StackHeaderTitle`), so the screen has no large title.
 *
 * Lab code, not a support claim.
 */

export function inlineRootHeader(title: string): StackOptions {
  return inlineTitleOptions(title);
}

export function pushedHeader(title: string): StackOptions {
  return {...inlineTitleOptions(title), headerBackButtonDisplayMode: 'minimal'};
}
