// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatSystemMessage",
  displayName: "Chat System Message",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Use ChatSystemMessage for concise, non-sender content inside a chat transcript. Choose the default variant for factual status notices and the divider variant for date or section breaks. Long default content wraps within the available width. It carries no live role: inside a ChatMessageList, the log announces new notices. The divider branch includes a labelled separator.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep the visible message concise and self-contained so it remains understandable without an icon.",
      },
      {
        guidance: true,
        description: "Use the divider variant for temporal or section boundaries and the default variant for factual status notices.",
      },
      {
        guidance: false,
        description: "Use ChatSystemMessage for sender-authored content; use ChatMessage and ChatMessageBubble instead.",
      },
      {
        guidance: false,
        description: "Use caller-provided icon artwork as the only source of meaning; the visible message must carry the same information.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "System message content: factual text or React content such as a date, join/leave notice, or status change. Long default content wraps within the available width.",
      required: true,
    },
    {
      name: "variant",
      type: "'default' | 'divider'",
      description: "Visual variant. 'default' renders centered text. 'divider' adds horizontal lines on each side via Divider: use for date separators and section breaks.",
      default: "'default'",
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description: "Optional caller-provided icon content. Rendered before the message in the default variant; the divider variant currently does not render it. Wrap in Icon for consistent sizing.",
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
