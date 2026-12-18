// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatMessage",
  displayName: "Chat Message",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Sender context wrapper: handles avatar, name, metadata, and alignment based on sender role.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "sender",
      type: "'user' | 'assistant' | 'system'",
      description: "Who sent this message: controls alignment and layout.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Free-form content: bubbles, asset lists, tool calls, images. Custom (non-bubble) children render flush with the message edge; wrap them in a ghost ChatMessageBubble to align them with the bubble text column.",
      required: true,
    },
    {
      name: "avatar",
      type: "React.ReactNode",
      description: "Avatar element rendered beside the message. Typically Avatar. `null`, booleans, and empty strings create no slot; any other content that renders nothing collapses its slot.",
    },
    {
      name: "name",
      type: "React.ReactNode",
      description: "Sender name rendered above the message body; it labels the message. `null`, booleans, and empty strings create no slot, and any other content that renders nothing collapses its slot; either way the message is labelled by the translated sender fallback. Use when the first child is raw content (not a bubble). If the first child is a bubble, put the name on the bubble's `name` prop instead.",
    },
    {
      name: "metadata",
      type: "React.ReactNode",
      description: "Metadata rendered below the message body. `null`, booleans, and empty strings create no slot; any other content that renders nothing collapses its slot. Use when the last child is raw content (not a bubble). If the last child is a bubble, put metadata on the bubble's `metadata` prop instead.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "Visual density. Inherited from list context if not set.",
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
