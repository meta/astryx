// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatSystemMessage",
  displayName: "Chat System Message",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "A centred non-sender notice in a transcript: a date break or a status change.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "variant",
      type: "'default' | 'divider'",
      description: "variant.",
      default: "'default'",
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description: "icon.",
    },
  ],
  examples: [
    {
      label: "Status notice",
      code: `
import {ChatSystemMessage} from '@astryxdesign/react-native';

<ChatSystemMessage children="Jordan joined the conversation" />
`,
    },
    {
      label: "Date separator",
      code: `
import {ChatSystemMessage} from '@astryxdesign/react-native';

<ChatSystemMessage variant="divider" children="Today" />
`,
    },
    {
      label: "Notice with an icon",
      code: `
import {ChatSystemMessage, Icon} from '@astryxdesign/react-native';

<ChatSystemMessage
  icon={<Icon icon="check" size="sm" color="inherit" />}
>
  Conversation exported. The export includes every message, attachment and tool result from this session.
</ChatSystemMessage>
`,
    },
  ],
};
