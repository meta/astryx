// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatMessageList (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatMessageList.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatMessageList',
  /** The list frame around the RN FlatList (the log); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** ChatMessage / ChatSystemMessage rows; each child becomes one FlatList cell keyed by its React key. */
    children: 'content',
    /** Shown in place of the list when there are no children. */
    emptyState: 'content',
  },
  sameMeaning: {
    children: "the component's content (the message rows), as on the web",
  },
  /**
   * core's `() => Promise<void>` is an async action whose pending state the list shows; no portable function type
   * returns a value, so the library type is imported (DECISIONS I2) instead of the prop going web-only.
   */
  typeOverrides: {scrollToTopAction: 'ChatScrollToTopAction'},
  typeImports: {
    ChatScrollToTopAction: 'Chat/chatTypes',
    ChatScrollComponent: 'Chat/chatTypes',
  },
  divergesFromUpstream: {
    announceOnComplete:
      'React Native has no log role or polite region, so core’s aria-busy log semantics (the completed message announced once) are done by the list itself when isStreaming ends',
    renderScrollComponent:
      "M4: a navigation tier wraps the list's scroll view to make it the screen's scroll target — the native stack's soft edge and content adjustment follow it — which needs the scroll view itself; the list is a plain FlatList in document order, bottom-anchored by behaviour, never inverted",
    keyboardDismissMode:
      "React Native's scroll view decides how a drag on the transcript treats the keyboard; the web has no software keyboard to dismiss. `on-drag` by default (a drag dismisses it), `interactive` lets the keyboard follow the finger (a KeyboardAccessoryView composer follows with it on iOS), `none` leaves it",
  },
  libraryProps: {
    announceOnComplete: {
      type: {kind: 'textOrBoolean'},
      optional: true,
      doc: 'Announces the finished reply once when `isStreaming` goes from true to false (finished or stopped), never token by token, and when an assistant ChatMessage arrives already complete (a new newest row while not streaming). `true` (default): the newest message’s words (Markdown marks dropped), or “Response complete” when its words are not in its props. A string: those words (shape them, e.g. “Reply finished. …”). `false`: nothing.',
    },
    renderScrollComponent: {
      type: {kind: 'named', name: 'ChatScrollComponent'},
      optional: true,
      doc: "Renders the transcript's scroll view from the props the list gives it (React Native FlatList's `renderScrollComponent`); the list clones the returned element with its ref and cells, so return a ScrollView or a component that hands them to one. For a navigation tier's wrapper that makes the list the screen's scroll target (the Astryx router's `useScreenScrollProps`; the legacy tier's `astryxChatScrollComponent`). The list is not inverted: a wrapper must not flip it or pad its top for the bar.",
    },
    keyboardDismissMode: {
      type: {kind: 'enum', values: ['none', 'on-drag', 'interactive']},
      optional: true,
      doc: "How a drag on the transcript treats the software keyboard (React Native's scroll view `keyboardDismissMode`): `on-drag` (default) dismisses it as the drag starts; `interactive` (iOS) lets the keyboard follow the finger down, and a composer in a KeyboardAccessoryView follows it; on Android, inside a ChatLayout, `interactive` hides the keyboard when a finger drags the transcript down (Google Messages' rule: once per drag, the composer keeps its focus and draft; an upward drag or a tap leaves it up); `none` leaves the keyboard up.",
    },
  },
};
