// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatMessageActions",
  displayName: "Chat Message Actions",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "The action row under an assistant reply: Copy, Good / Bad, Regenerate, Share, then the app's own.\n\nOn React Native (iOS and Android): this library only: Core and lab have no such component.\n\nNotes:\n- Core Chat has no message-actions component; core puts a copy button in ChatMessageMetadata’s `footer`, which is where this row goes.\n- Copy is drawn only with a clipboard engine (React Native core has none). Share calls back: the app opens the system share sheet (no share capability seam yet).\n- No overflow menu when the row is too narrow, no version pager of its own (pass one as a child) and no shared item list with the long-press ContextMenu: the app keeps the two in step.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "The row's name for screen readers (core Toolbar `label`). Defaults to the catalog's \"Message actions\".",
    },
    {
      name: "copyText",
      type: "string",
      description: "The message's text: shows Copy (through the clipboard capability; drawn only when an engine is available).",
    },
    {
      name: "onCopy",
      type: "() => void",
      description: "Called after the text is on the clipboard (core CodeBlock `onCopy`).",
    },
    {
      name: "onRegenerate",
      type: "() => void",
      description: "Shows Regenerate and is called when it is pressed.",
    },
    {
      name: "onShare",
      type: "() => void",
      description: "Shows Share and is called when it is pressed (the app opens its share sheet).",
    },
    {
      name: "feedback",
      type: "ChatMessageFeedback",
      description: "The current rating; with `onFeedbackChange`, Good and Bad are toggle buttons (`thumbsUp`/`thumbsDown`).",
    },
    {
      name: "onFeedbackChange",
      type: "(feedback: ChatMessageFeedback) => void",
      description: "Shows Good and Bad and is called with the next rating (a pressed toggle pressed again clears it: `null`).",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Turns every action off (while the reply is still being written).",
      default: "false",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "More actions after the presets (IconButtons, a version pager).",
    },
  ],
  examples: [
    {
      label: "Copy, Good / Bad, Regenerate, Share",
      code: `
import {ChatMessageActions} from '@astryxdesign/react-native';

<ChatMessageActions copyText="A debounced function waits until calls stop." />
`,
    },
    {
      label: "Under an assistant reply",
      code: `
import {ChatMessage, ChatMessageActions, ChatMessageBubble, Text} from '@astryxdesign/react-native';

<ChatMessage
  sender="assistant"
  metadata={
    <ChatMessageActions
      copyText="Tides follow the Moon."
      onRegenerate={() => {}}
      onShare={() => {}}
      onFeedbackChange={() => {}}
    />
  }
>
  <ChatMessageBubble variant="ghost" width="fill">
    <Text>Tides follow the Moon.</Text>
  </ChatMessageBubble>
</ChatMessage>
`,
    },
  ],
};
