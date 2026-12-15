// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatMessageList.doc.mjs) with this library's additions (./ChatMessageList.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   announceOnComplete (React Native has no log role or polite region, so core’s aria-busy log semantics (the completed message announced once) are done by the list itself when isStreaming ends)
//   renderScrollComponent (M4: a navigation tier wraps the list's scroll view to make it the screen's scroll target — the native stack's soft edge and content adjustment follow it — which needs the scroll view itself; the list is a plain FlatList in document order, bottom-anchored by behaviour, never inverted)
//   keyboardDismissMode (React Native's scroll view decides how a drag on the transcript treats the keyboard; the web has no software keyboard to dismiss. `on-drag` by default (a drag dismisses it), `interactive` lets the keyboard follow the finger (a KeyboardAccessoryView composer follows with it on iOS), `none` leaves it)
// library additions (core does not document them; offered on iOS and Android): announceOnComplete, renderScrollComponent, keyboardDismissMode
// type overrides:
//   scrollToTopAction (doc type replaced by `ChatScrollToTopAction`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   ChatScrollToTopAction (src/Chat/chatTypes)
//   ChatScrollComponent (src/Chat/chatTypes)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {
  ChatScrollComponent,
  ChatScrollToTopAction,
} from '../Chat/chatTypes';

/** ChatMessageList core contract: shared by iOS and Android. */
export interface ChatMessageListCoreProps extends AstryxSharedBaseProps {
  /** Message elements: typically ChatMessage or ChatSystemMessage. */
  children: React.ReactNode;
  /** Content shown when the list has no messages. */
  emptyState?: React.ReactNode;
  /** Async action fired when user scrolls to top. Use for loading older messages. Wrapped in useTransition: shows a spinner at the top while pending. */
  scrollToTopAction?: ChatScrollToTopAction;
  /** Visual density: flows to child messages via context. */
  density?: 'compact' | 'balanced' | 'spacious';
  /** Gap between top-level message rows. Defaults to the selected density; override for LLM event streams or independent rows that need different spacing from density. */
  gap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Vertical alignment when the list is shorter than its container. 'bottom' fills free space with a spacer so short conversations sit above the composer; 'top' omits the spacer so messages start at the top. Only affects a non-full list; overflowing lists scroll identically, preserving auto-scroll-to-bottom. */
  align?: 'top' | 'bottom';
  /** Whether an assistant message is actively streaming. Marks the log aria-busy so screen readers wait and announce the completed message once instead of re-announcing partial text on every token. */
  isStreaming?: boolean;
  /** Announces the finished reply once when `isStreaming` goes from true to false (finished or stopped), never token by token, and when an assistant ChatMessage arrives already complete (a new newest row while not streaming). `true` (default): the newest message’s words (Markdown marks dropped), or “Response complete” when its words are not in its props. A string: those words (shape them, e.g. “Reply finished. …”). `false`: nothing. */
  announceOnComplete?: string | boolean;
  /** Renders the transcript's scroll view from the props the list gives it (React Native FlatList's `renderScrollComponent`); the list clones the returned element with its ref and cells, so return a ScrollView or a component that hands them to one. For a navigation tier's wrapper that makes the list the screen's scroll target (the Astryx router's `useScreenScrollProps`; the legacy tier's `astryxChatScrollComponent`). The list is not inverted: a wrapper must not flip it or pad its top for the bar. */
  renderScrollComponent?: ChatScrollComponent;
  /** How a drag on the transcript treats the software keyboard (React Native's scroll view `keyboardDismissMode`): `on-drag` (default) dismisses it as the drag starts; `interactive` (iOS) lets the keyboard follow the finger down, and a composer in a KeyboardAccessoryView follows it; on Android, inside a ChatLayout, `interactive` hides the keyboard when a finger drags the transcript down (Google Messages' rule: once per drag, the composer keeps its focus and draft; an upward drag or a tap leaves it up); `none` leaves the keyboard up. */
  keyboardDismissMode?: 'none' | 'on-drag' | 'interactive';
}

export const CHAT_MESSAGE_LIST_CONTRACT: ContractData = {
  name: 'ChatMessageList',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    emptyState: {kind: 'content', required: false},
    scrollToTopAction: {kind: 'named', required: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
      default: 'balanced',
    },
    gap: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    align: {
      kind: 'enum',
      required: false,
      values: ['top', 'bottom'],
      default: 'bottom',
    },
    isStreaming: {kind: 'boolean', required: false, default: false},
    announceOnComplete: {kind: 'textOrBoolean', required: false},
    renderScrollComponent: {kind: 'named', required: false},
    keyboardDismissMode: {
      kind: 'enum',
      required: false,
      values: ['none', 'on-drag', 'interactive'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [
    'announceOnComplete',
    'renderScrollComponent',
    'keyboardDismissMode',
  ],
  typeOverrides: ['scrollToTopAction'],
};
