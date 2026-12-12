// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatLayout.doc.mjs) with this library's additions (./ChatLayout.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   scrollRef (a ref to a web scroll element (HTMLElement); on React Native the ChatMessageList FlatList is the scroll container and reports to the layout through context)
// diverges from upstream:
//   fillsScreen (a chat inside a scrolling page: core's layout fills its CSS container; here the frame measures its window top (below whatever header sits above it) and takes the rest of the window's height, so the composer docks at the bottom of the screen)
//   dockChrome (Core's dock paints the frosted body layer; here the dock's KeyboardAccessoryView can paint the chrome glass (the platform's glass where present), a solid surface, or nothing beyond the body colour (default), filling the dock down to the keyboard or the screen's edge)
//   dockInset (iOS Messages insets its composer 16 pt from the screen's sides: core's dock pads its content by density only)
//   restingDockInset (iOS Messages insets its composer 28 pt from the screen's sides while the keyboard is hidden and 16 pt while it is up: core's dock has no software keyboard and pads its content by density only; here the dock's KeyboardAccessoryView pads its frame's sides by the same branch as its bottom padding)
//   keyboardGap (iOS Messages floats its composer 16 pt above the keyboard and lower at rest: core's dock has no software keyboard; here the dock's KeyboardAccessoryView adds the gap to its keyboard padding (KeyboardAccessoryView's `keyboardGap`))
// library additions (core does not document them; offered on iOS and Android): dockInset, restingDockInset, keyboardGap, fillsScreen, dockChrome
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatLayout core contract: shared by iOS and Android. */
export interface ChatLayoutCoreProps extends AstryxSharedBaseProps {
  /** Message content: typically ChatMessageList. Flows naturally in the page and scrolls with the container. */
  children: React.ReactNode;
  /** Composer element: typically ChatComposer. Fixed to the bottom with a frosted glass dock. */
  composer: React.ReactNode;
  /** Content shown when children is empty. Centered vertically in the message area. */
  emptyState?: React.ReactNode;
  /** Scroll-to-bottom button rendered above the composer. Defaults to ChatLayoutScrollButton with auto-scroll integration. Pass null to hide. */
  scrollButton?: React.ReactNode;
  /** Visual density: controls dock padding, message-area max-width and inline padding, and the height of the frosted glass blur layer. */
  density?: 'compact' | 'balanced' | 'spacious';
  /** The dock's side inset in pt: the space between the screen's (or the frame's) leading and trailing edges and the docked composer (16 for Messages' composer). Default by density, unchanged: 8 compact, 12 balanced, 16 spacious. The bottom padding and the keyboard's rest margin do not change. */
  dockInset?: number;
  /** The dock's side inset in pt while the keyboard does not cover the dock (28 for Messages' composer at rest, with `dockInset={16}` under the keyboard). Default `dockInset` (or the density's side inset): one inset in both states, unchanged. The switch lands in the dock's own keyboard padding commit (the same branch as its bottom padding: at a show's start, and at a hide's start — after an interactive drag's release, never during the drag), so only the composer's width changes and the transcript is never laid out for it. On iOS with the native keyboard dock that width change animates natively with Messages' timing (on the keyboard's curve during a show or hide, a short spring after an interactive dismissal; none with Reduce Motion). Not applied with Android's native keyboard dock yet (`dockInset` in both states). */
  restingDockInset?: number;
  /** Extra space in pt between the docked composer and the keyboard's top while the keyboard is up (KeyboardAccessoryView's `keyboardGap`; default 0: the density's dock padding alone, 8 pt compact). Part of the dock's keyboard padding, so it moves with the keyboard and never re-lays the composer or the transcript; the keyboard-hidden rest is unchanged (8 for Messages' 16 pt over a compact dock on iOS). Not applied with Android's native keyboard dock yet. */
  keyboardGap?: number;
  /** Sizes the layout to the rest of the screen below its measured top (window height minus its window top), for a chat placed in a scrolling page under a header of unknown height; the composer docks at the bottom of the screen. Without it the layout fills its flex container. */
  fillsScreen?: boolean;
  /** The bar behind the docked composer, filling the dock down to the keyboard or the screen's edge (KeyboardAccessoryView's `chrome`): the chrome glass (the platform's glass where present), a solid surface, or none (default: the dock's body colour). Solid under Reduce Transparency and Increase Contrast. */
  dockChrome?: 'glass' | 'solid' | 'none';
}

export const CHAT_LAYOUT_CONTRACT: ContractData = {
  name: 'ChatLayout',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    composer: {kind: 'content', required: true},
    emptyState: {kind: 'content', required: false},
    scrollButton: {kind: 'content', required: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
      default: 'balanced',
    },
    dockInset: {kind: 'number', required: false},
    restingDockInset: {kind: 'number', required: false},
    keyboardGap: {kind: 'number', required: false},
    fillsScreen: {kind: 'boolean', required: false},
    dockChrome: {
      kind: 'enum',
      required: false,
      values: ['glass', 'solid', 'none'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['scrollRef'],
  divergesFromUpstream: [
    'fillsScreen',
    'dockChrome',
    'dockInset',
    'restingDockInset',
    'keyboardGap',
  ],
  typeOverrides: [],
};
