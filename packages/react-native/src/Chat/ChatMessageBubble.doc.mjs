// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatMessageBubble",
  displayName: "Chat Message Bubble",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Styled content container for the chat \"bubble.\" Reads sender from parent ChatMessage context to auto-style the background. Use filled for standard messages and ghost when content needs alignment without a visible boundary. Supports name/metadata slots aligned with bubble padding, and multi-bubble grouping via the group prop for consecutive messages from the same sender.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- width takes only \"fill\" (core’s \"100%\"): pixel numbers and other CSS lengths have no portable form.\n- String content renders through the library’s Markdown and inherits its gaps (syntax subset, inline links without a hit floor).\n- tone and hasTail are ahead of core (core paints both senders neutral and leaves the per-sender colour to themes; its run shape is corner radii only). The tail is a straight triangle, not the platform’s curved hook, and it reaches `space.s2` past the bubble’s edge, into the list’s inline padding. In the accent tone, Markdown links and code keep their own colours.\n\nNative additions: bubble tail.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Bubble content: text, Markdown, or any ReactNode.",
      required: true,
    },
    {
      name: "variant",
      type: "'filled' | 'ghost'",
      description: "Visual variant. 'filled' renders sender-colored background (default). 'ghost' renders transparent background but keeps padding for alignment.",
      default: "'filled'",
    },
    {
      name: "name",
      type: "React.ReactNode",
      description: "Sender name rendered above the bubble, aligned with bubble text padding. Use on the first bubble in a message. Non-rendering scalar values (null, undefined, booleans, and the empty string) omit the aligned wrapper; numeric 0 remains aligned. If the first content is raw (no bubble), use ChatMessage's `name` prop instead.",
    },
    {
      name: "metadata",
      type: "React.ReactNode",
      description: "Metadata content rendered below the bubble, aligned with bubble text padding. Use on the last bubble in a message. Non-rendering scalar values (null, undefined, booleans, and the empty string) omit the aligned wrapper; numeric 0 remains aligned. If the last content is raw (no bubble), use ChatMessage's `metadata` prop instead.",
    },
    {
      name: "group",
      type: "'first' | 'middle' | 'last'",
      description: "Position within a multi-bubble group. Controls corner radius reduction on the sender side. Leave unset for standalone bubbles (full radius).",
    },
    {
      name: "width",
      type: "'fill'",
      description: "Width of the bubble (number = pixels, string = used as-is). When set, replaces the default max(80%, 280 dp) width cap. Combine with variant=\"ghost\" to let custom content (an artifact card, attachments) span the full message column. Native values: `fill` is the web's `\"100%\"`.",
    },
    {
      name: "tone",
      type: "'neutral' | 'accent' | 'sender'",
      description: "The filled bubble's colour: `neutral` (default, core's look for both senders), `accent` (the accent fill with on-accent words), or `sender` (the user's bubbles in the accent, everyone else's neutral). A ghost bubble stays transparent.",
    },
    {
      name: "hasTail",
      type: "boolean",
      description: "Draws a tail at the bubble's bottom corner on the sender's side (the inline end for the user, the inline start for others; it follows right-to-left), in the bubble's fill. Put it on the last bubble of a run. Not drawn on a ghost or system bubble.",
    },
  ],
  examples: [
    {
      label: "Filled bubble with Markdown",
      code: `
import {ChatMessageBubble} from '@astryxdesign/react-native';

<ChatMessageBubble
  children={"Revenue is up **12%** and churn is flat. See the [full report](https://example.com/report) for the breakdown:\\n\\n- New accounts: 214\\n- Expansion: \`+8%\`"}
/>
`,
    },
    {
      label: "Name and metadata slots",
      code: `
import {ChatMessageBubble, ChatMessageMetadata} from '@astryxdesign/react-native';

<ChatMessageBubble
  name="Astra"
  metadata={
    <ChatMessageMetadata
      timestamp="9:41 AM"
      footer="Model: v2"
    />
  }
>
  Here is the summary you asked for.
</ChatMessageBubble>
`,
    },
    {
      label: "Consecutive bubbles from one sender",
      code: `
import {ChatMessageBubble} from '@astryxdesign/react-native';

<>
  <ChatMessageBubble
    group="first"
  >
    Three things changed overnight.
  </ChatMessageBubble>
  <ChatMessageBubble
    group="middle"
  >
    The build cache was cleared.
  </ChatMessageBubble>
  <ChatMessageBubble
    group="last"
  >
    And the nightly run is green again.
  </ChatMessageBubble>
</>
`,
    },
    {
      label: "Ghost bubble spanning the column",
      code: `
import {ChatMessageBubble, CodeBlock} from '@astryxdesign/react-native';

<ChatMessageBubble
  variant="ghost"
  width="fill"
>
  <CodeBlock
    title="report.ts"
    language="typescript"
    width="fill"
    code={"export const growth = 0.12;\\nexport const churn = 0;"}
  />
</ChatMessageBubble>
`,
    },
    {
      label: "Sender tones and a tail",
      code: `
import {ChatMessage, ChatMessageBubble, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <ChatMessage sender="assistant">
    <ChatMessageBubble tone="sender" group="first">
      Are we still on for seven?
    </ChatMessageBubble>
    <ChatMessageBubble tone="sender" group="last" hasTail>
      I can bring the salad.
    </ChatMessageBubble>
  </ChatMessage>
  <ChatMessage sender="user">
    <ChatMessageBubble tone="sender" hasTail>
      Yes! See you there.
    </ChatMessageBubble>
  </ChatMessage>
</VStack>
`,
    },
  ],
};
