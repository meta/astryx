// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatMessageMetadata",
  displayName: "Chat Message Metadata",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Place ChatMessageMetadata below a message or in the last ChatMessageBubble metadata slot to show a timestamp, footer content, and optional delivery status. Non-rendering scalar slots (booleans and empty strings) create no separator; numeric zero remains visible. Composite React content remains caller-owned.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Put metadata in the last bubble metadata slot when the message uses bubbles, so it follows the bubble content.",
      },
      {
        guidance: true,
        description: "Pass timestamp and footer content independently; separators are omitted for non-rendering scalar slots. Composite React nodes are used as supplied.",
      },
      {
        guidance: false,
        description: "Do not supply footer actions without their own accessible names and interaction behavior; the metadata row does not own those controls.",
      },
      {
        guidance: false,
        description: "Do not put the same metadata on both a bubble and its enclosing message.",
      },
    ],
  },
  props: [
    {
      name: "timestamp",
      type: "React.ReactNode",
      description: "Timestamp content: a string or Timestamp component.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "Footer content: model info, reaction buttons, copy button.",
    },
    {
      name: "status",
      type: "'sending' | 'sent' | 'delivered' | 'read' | 'error'",
      description: "Message delivery status. Shows icon + label.",
    },
  ],
  examples: [
    {
      label: "Timestamp, footer and status",
      code: `
import {ChatMessageMetadata} from '@astryxdesign/react-native';

<ChatMessageMetadata timestamp="9:41 AM" footer="Edited" status="read" />
`,
    },
    {
      label: "With a Timestamp",
      code: `
import {ChatMessageMetadata, Timestamp} from '@astryxdesign/react-native';

<ChatMessageMetadata
  status="delivered"
  timestamp={<Timestamp value="2026-01-15T09:41:00Z" format="time" />}
/>
`,
    },
    {
      label: "Every delivery status",
      code: `
import {ChatMessageMetadata} from '@astryxdesign/react-native';

<>
  <ChatMessageMetadata
    timestamp="Just now"
    status="sending"
  />
  <ChatMessageMetadata
    timestamp="Just now"
    status="sent"
  />
  <ChatMessageMetadata
    timestamp="Just now"
    status="delivered"
  />
  <ChatMessageMetadata
    timestamp="Just now"
    status="read"
  />
  <ChatMessageMetadata
    timestamp="Just now"
    status="error"
  />
</>
`,
    },
  ],
};
