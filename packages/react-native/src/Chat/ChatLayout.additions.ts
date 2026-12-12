// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatLayout (rn-library.md section 4; authored by A §1.2: upstream has no components/ChatLayout.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatLayout',
  /** The layout frame (message area + composer dock); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The message area: usually ChatMessageList, which owns the scrolling. */
    children: 'content',
    /** The docked composer: usually ChatComposer. */
    composer: 'content',
    /** Centred in the message area when children is empty. */
    emptyState: 'content',
    /** Replaces the default ChatLayoutScrollButton; null hides it. */
    scrollButton: 'content',
  },
  sameMeaning: {
    children: "the component's content (the message area), as on the web",
  },
  divergesFromUpstream: {
    fillsScreen:
      "a chat inside a scrolling page: core's layout fills its CSS container; here the frame measures its window top (below whatever header sits above it) and takes the rest of the window's height, so the composer docks at the bottom of the screen",
    dockChrome:
      "Core's dock paints the frosted body layer; here the dock's KeyboardAccessoryView can paint the chrome glass (the platform's glass where present), a solid surface, or nothing beyond the body colour (default), filling the dock down to the keyboard or the screen's edge",
    dockInset:
      "iOS Messages insets its composer 16 pt from the screen's sides: core's dock pads its content by density only",
    restingDockInset:
      "iOS Messages insets its composer 28 pt from the screen's sides while the keyboard is hidden and 16 pt while it is up: core's dock has no software keyboard and pads its content by density only; here the dock's KeyboardAccessoryView pads its frame's sides by the same branch as its bottom padding",
    keyboardGap:
      "iOS Messages floats its composer 16 pt above the keyboard and lower at rest: core's dock has no software keyboard; here the dock's KeyboardAccessoryView adds the gap to its keyboard padding (KeyboardAccessoryView's `keyboardGap`)",
  },
  libraryProps: {
    dockInset: {
      type: {kind: 'number'},
      optional: true,
      doc: "The dock's side inset in pt: the space between the screen's (or the frame's) leading and trailing edges and the docked composer (16 for Messages' composer). Default by density, unchanged: 8 compact, 12 balanced, 16 spacious. The bottom padding and the keyboard's rest margin do not change.",
    },
    restingDockInset: {
      type: {kind: 'number'},
      optional: true,
      doc: "The dock's side inset in pt while the keyboard does not cover the dock (28 for Messages' composer at rest, with `dockInset={16}` under the keyboard). Default `dockInset` (or the density's side inset): one inset in both states, unchanged. The switch lands in the dock's own keyboard padding commit (the same branch as its bottom padding: at a show's start, and at a hide's start — after an interactive drag's release, never during the drag), so only the composer's width changes and the transcript is never laid out for it. On iOS with the native keyboard dock that width change animates natively with Messages' timing (on the keyboard's curve during a show or hide, a short spring after an interactive dismissal; none with Reduce Motion). Not applied with Android's native keyboard dock yet (`dockInset` in both states).",
    },
    keyboardGap: {
      type: {kind: 'number'},
      optional: true,
      doc: "Extra space in pt between the docked composer and the keyboard's top while the keyboard is up (KeyboardAccessoryView's `keyboardGap`; default 0: the density's dock padding alone, 8 pt compact). Part of the dock's keyboard padding, so it moves with the keyboard and never re-lays the composer or the transcript; the keyboard-hidden rest is unchanged (8 for Messages' 16 pt over a compact dock on iOS). Not applied with Android's native keyboard dock yet.",
    },
    fillsScreen: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Sizes the layout to the rest of the screen below its measured top (window height minus its window top), for a chat placed in a scrolling page under a header of unknown height; the composer docks at the bottom of the screen. Without it the layout fills its flex container.',
    },
    dockChrome: {
      type: {kind: 'enum', values: ['glass', 'solid', 'none']},
      optional: true,
      doc: "The bar behind the docked composer, filling the dock down to the keyboard or the screen's edge (KeyboardAccessoryView's `chrome`): the chrome glass (the platform's glass where present), a solid surface, or none (default: the dock's body colour). Solid under Reduce Transparency and Increase Contrast.",
    },
  },
  webOnly: {
    scrollRef:
      'a ref to a web scroll element (HTMLElement); on React Native the ChatMessageList FlatList is the scroll container and reports to the layout through context',
  },
};
