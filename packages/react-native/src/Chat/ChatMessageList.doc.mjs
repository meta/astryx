// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatMessageList",
  displayName: "Chat Message List",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Presentational message container with density context and infinite scroll support. A flex spacer pushes messages to the bottom when the list isn't full; set align=\"top\" to start messages at the top instead.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No log role or polite live region: React Native has neither for a list, so most new messages are not announced; isStreaming sets busy on the list frame (what VoiceOver/TalkBack do with it is not measured).\n- Finished replies are announced by the list itself (announceOnComplete): once when isStreaming ends, or when an assistant message arrives complete; the words default to the newest message’s text when its props spell it out. Not heard on a device.\n- scrollToTopAction fires from the FlatList’s start-reached callback, which also fires when a short list already shows its top (once the mount settled); core waits for a scroll to the top.\n- The list is not inverted: rows read oldest → newest in document order, and the list scrolls itself to the end on mount, on an append while at the latest, on a stream step and when the frame under it changes. Whether a device reaches the end without a visible jump, and the screen-reader order, are not measured here.\n- Not offered here: `aria-live` (web only).",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Message elements: typically ChatMessage or ChatSystemMessage.",
      required: true,
    },
    {
      name: "emptyState",
      type: "React.ReactNode",
      description: "Content shown when the list has no messages.",
    },
    {
      name: "scrollToTopAction",
      type: "ChatScrollToTopAction",
      description: "Async action fired when user scrolls to top. Use for loading older messages. Wrapped in useTransition: shows a spinner at the top while pending.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "Visual density: flows to child messages via context.",
      default: "'balanced'",
    },
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Gap between top-level message rows. Defaults to the selected density; override for LLM event streams or independent rows that need different spacing from density.",
    },
    {
      name: "align",
      type: "'top' | 'bottom'",
      description: "Vertical alignment when the list is shorter than its container. 'bottom' fills free space with a spacer so short conversations sit above the composer; 'top' omits the spacer so messages start at the top. Only affects a non-full list; overflowing lists scroll identically, preserving auto-scroll-to-bottom.",
      default: "'bottom'",
    },
    {
      name: "isStreaming",
      type: "boolean",
      description: "Whether an assistant message is actively streaming. Marks the log busy so screen readers wait and announce the completed message once instead of re-announcing partial text on every token.",
      default: "false",
    },
    {
      name: "announceOnComplete",
      type: "string | boolean",
      description: "Announces the finished reply once when `isStreaming` goes from true to false (finished or stopped), never token by token, and when an assistant ChatMessage arrives already complete (a new newest row while not streaming). `true` (default): the newest message’s words (Markdown marks dropped), or “Response complete” when its words are not in its props. A string: those words (shape them, e.g. “Reply finished. …”). `false`: nothing.",
    },
    {
      name: "renderScrollComponent",
      type: "ChatScrollComponent",
      description: "Renders the transcript's scroll view from the props the list gives it (React Native FlatList's `renderScrollComponent`); the list clones the returned element with its ref and cells, so return a ScrollView or a component that hands them to one. To make the list the screen's scroll target, return a navigation tier's wrapper (the Astryx router's `useScreenScrollProps`, from `@astryxdesign/react-native/navigation`). The list is not inverted: a wrapper must not flip it or pad its top for the bar.",
    },
    {
      name: "keyboardDismissMode",
      type: "'none' | 'on-drag' | 'interactive'",
      description: "How a drag on the transcript treats the software keyboard (React Native's scroll view `keyboardDismissMode`): `on-drag` (default) dismisses it as the drag starts; `interactive` (iOS) lets the keyboard follow the finger down, and a composer in a KeyboardAccessoryView follows it; on Android, inside a ChatLayout, `interactive` hides the keyboard when a finger drags the transcript down (Google Messages' rule: once per drag, the composer keeps its focus and draft; an upward drag or a tap leaves it up); `none` leaves the keyboard up.",
    },
  ],
  examples: [
    {
      label: "Streaming reply",
      code: `
import {Button, ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/react-native';

<>
  <ChatMessageList
    isStreaming={false}
  >
    <ChatMessage sender="user">
      <ChatMessageBubble>
        Why is the nightly build red?
      </ChatMessageBubble>
    </ChatMessage>
    <ChatMessage sender="assistant">
      <ChatMessageBubble>
        {"Here is the plan:\\n\\n1. Read the failing test.\\n2. Fix the theme lookup.\\n3. Re-run the suite.\\n\\nI will start with **step 1**."}
      </ChatMessageBubble>
    </ChatMessage>
  </ChatMessageList>
  <Button
    label="Stream the reply again"
    variant="secondary"
    onClick={handleClick}
  />
</>
`,
    },
    {
      label: "Announce the finished reply",
      code: `
import {Button, ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/react-native';

<>
  <ChatMessageList
    announceOnComplete="Reply finished. Here is the plan."
    isStreaming={false}
  >
    <ChatMessage sender="user">
      <ChatMessageBubble>
        Why is the nightly build red?
      </ChatMessageBubble>
    </ChatMessage>
    <ChatMessage sender="assistant">
      <ChatMessageBubble>
        {"Here is the plan:\\n\\n1. Read the failing test.\\n2. Fix the theme lookup.\\n3. Re-run the suite.\\n\\nI will start with **step 1**."}
      </ChatMessageBubble>
    </ChatMessage>
  </ChatMessageList>
  <Button
    label="Stream the reply again"
    variant="secondary"
    onClick={handleClick}
  />
</>
`,
    },
    {
      label: "Loading older messages",
      code: `
import {ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/react-native';

<ChatMessageList
  scrollToTopAction={scrollToTopAction}
>
  <ChatMessage sender="user">
    <ChatMessageBubble>
      Message 1: scroll to the top to load older messages.
    </ChatMessageBubble>
  </ChatMessage>
  <ChatMessage sender="assistant">
    <ChatMessageBubble>
      Message 2: scroll to the top to load older messages.
    </ChatMessageBubble>
  </ChatMessage>
  <ChatMessage sender="user">
    <ChatMessageBubble>
      Message 3: scroll to the top to load older messages.
    </ChatMessageBubble>
  </ChatMessage>
  {/* …and 9 more ChatMessage like these */}
</ChatMessageList>
`,
    },
    {
      label: "Loading older messages above a short thread",
      code: `
import {ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/react-native';

<ChatMessageList
  scrollToTopAction={scrollToTopAction}
>
  <ChatMessage sender="user">
    <ChatMessageBubble>
      Message 1: scroll to the top to load older messages.
    </ChatMessageBubble>
  </ChatMessage>
  <ChatMessage sender="assistant">
    <ChatMessageBubble>
      Message 2: scroll to the top to load older messages.
    </ChatMessageBubble>
  </ChatMessage>
  <ChatMessage sender="user">
    <ChatMessageBubble>
      Message 3: scroll to the top to load older messages.
    </ChatMessageBubble>
  </ChatMessage>
</ChatMessageList>
`,
    },
    {
      label: "System notices and tool calls",
      code: `
import {ChatMessage, ChatMessageBubble, ChatMessageList, ChatSystemMessage, ChatToolCalls} from '@astryxdesign/react-native';

<ChatMessageList
  gap={3}
>
  <ChatSystemMessage variant="divider">
    Today
  </ChatSystemMessage>
  <ChatMessage sender="user">
    <ChatMessageBubble>Run the tests.</ChatMessageBubble>
  </ChatMessage>
  <ChatMessage sender="assistant">
    <ChatToolCalls
      calls={[
        {
          name: "run_tests",
          status: "complete",
          target: "npm test",
          duration: "3.4s",
        },
      ]}
    />
    <ChatMessageBubble>
      All 212 tests pass.
    </ChatMessageBubble>
  </ChatMessage>
  <ChatSystemMessage>
    Jordan left the conversation
  </ChatSystemMessage>
</ChatMessageList>
`,
    },
    {
      label: "Empty state",
      code: `
import {ChatMessageList, EmptyState} from '@astryxdesign/react-native';

<ChatMessageList
  emptyState={
    <EmptyState
      title="No messages yet"
      description="Ask anything to start."
    />
  }
>
  {null}
</ChatMessageList>
`,
    },
  ],
};
