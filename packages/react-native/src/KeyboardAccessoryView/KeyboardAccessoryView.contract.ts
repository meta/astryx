// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Chat/ChatLayout.doc.mjs by A §1.2
// Added here: core has
// no keyboard-docked container — ChatLayout docks its composer itself on the web — and React Native's own
// `InputAccessoryView` is deprecated in 0.88, so the library offers the container every docked composer (ChatLayout's,
// a sheet's footer) can use. The vocabulary is the library's own: `children` as everywhere, `restsAboveSafeArea` in
// the platform layer's verb-phrase form for a boolean view prop.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** KeyboardAccessoryView core contract: shared by iOS and Android. */
export interface KeyboardAccessoryViewCoreProps extends AstryxSharedBaseProps {
  /** The composer (or any bottom-docked content). Laid out at the frame's top; the frame pads below it. */
  children: React.ReactNode;
  /** With the keyboard hidden, whether the content rests above the window's bottom inset (the home indicator, the app-fed bottom inset) and the chrome floating over that edge beyond it (a navigator's tab bar the screen runs under; default) or flush with the bottom (a sheet's footer that pads itself). The keyboard, when it shows, covers both: the content sits on the keyboard. */
  restsAboveSafeArea?: boolean;
  /** A bar behind the composer, filling the frame down to the keyboard or the screen's edge: the chrome glass (the platform's glass where present), a solid surface, or none (default; the composer draws its own background). Solid under Reduce Transparency and Increase Contrast, and inside a sheet (never glass on another material). */
  chrome?: 'glass' | 'solid' | 'none';
  /** The `nativeID` of a view in the accessory's layout (an ancestor's descendant: a chat transcript's container) whose first scroll view rides the keyboard with the content on iOS, through the platform's keyboard dock: its bottom content inset follows how far the content has risen above its rest, frame by frame, and a list at its end stays at its end — the newest row glued to the composer. For an accessory laid over the list (ChatLayout's), not one in flow above it. Without the dock the layout moves the list, as before. On Android (the platform's keyboard dock) that scroll view rides nothing; a finger dragging it down hides the keyboard instead, once per drag, and the focused field keeps its focus (Google Messages' rule; ChatLayout passes it for a ChatMessageList with `keyboardDismissMode="interactive"`). */
  transcriptId?: string;
  /** Space in pt kept between the content and the keyboard's top while a docked keyboard covers the frame (default 0: the content sits on the keyboard). It is part of the frame's bottom padding, never of the content: it lands in the keyboard change's own padding commit, which the platform's keyboard dock compensates on iOS, so a composer floated higher above the keyboard than above its rest (Messages' 16 pt) changes size on no keyboard event. The keyboard-hidden rest is unchanged. iOS (and without the platform's dock); not applied with Android's native dock yet. */
  keyboardGap?: number;
}

export const KEYBOARD_ACCESSORY_VIEW_CONTRACT: ContractData = {
  name: 'KeyboardAccessoryView',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    restsAboveSafeArea: {kind: 'boolean', required: false, default: true},
    chrome: {
      kind: 'enum',
      values: ['glass', 'solid', 'none'],
      required: false,
      default: 'none',
    },
    transcriptId: {kind: 'string', required: false},
    keyboardGap: {kind: 'number', required: false, default: 0},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
