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
    description: "Chat Message Metadata.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "timestamp",
      type: "React.ReactNode",
      description: "timestamp.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "footer.",
    },
    {
      name: "status",
      type: "'sending' | 'sent' | 'delivered' | 'read' | 'error'",
      description: "status.",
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
