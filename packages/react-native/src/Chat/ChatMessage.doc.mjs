// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatMessage",
  displayName: "Chat Message",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "The sender wrapper of one chat message: avatar, name, body, metadata and alignment.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "sender",
      type: "'user' | 'assistant' | 'system'",
      description: "sender.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "avatar",
      type: "React.ReactNode",
      description: "avatar.",
    },
    {
      name: "name",
      type: "React.ReactNode",
      description: "name.",
    },
    {
      name: "metadata",
      type: "React.ReactNode",
      description: "metadata.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "density.",
      default: "'balanced'",
    },
  ],
  examples: [
    {
      label: "User and assistant",
      code: `
import {Avatar, ChatMessage, ChatMessageBubble, ChatMessageMetadata} from '@astryxdesign/react-native';

<>
  <ChatMessage
    sender="user"
    avatar={<Avatar name="Jordan Lee" size="sm" />}
  >
    <ChatMessageBubble
      metadata={<ChatMessageMetadata timestamp="9:40 AM" status="read" />}
    >
      Can you summarize this report?
    </ChatMessageBubble>
  </ChatMessage>
  <ChatMessage
    sender="assistant"
    avatar={<Avatar name="Astra" size="sm" />}
  >
    <ChatMessageBubble name="Astra" group="first">
      Sure. Revenue is up **12%** quarter over quarter.
    </ChatMessageBubble>
    <ChatMessageBubble
      group="last"
      metadata={<ChatMessageMetadata timestamp="9:41 AM" />}
    >
      Churn is flat.
    </ChatMessageBubble>
  </ChatMessage>
</>
`,
    },
    {
      label: "Raw content with message-level name and metadata",
      code: `
import {ChatMessage, ChatMessageBubble} from '@astryxdesign/react-native';

<ChatMessage
  sender="assistant"
  name="Astra"
  metadata="Generated in 2.1s"
>
  <ChatMessageBubble variant="ghost">
    An answer drawn without a filled bubble, aligned with the bubble text column.
  </ChatMessageBubble>
</ChatMessage>
`,
    },
  ],
};
