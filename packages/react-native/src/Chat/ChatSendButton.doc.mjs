// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatSendButton",
  displayName: "Chat Send Button",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "The circular send/stop toggle of the chat composer.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "isStopShown",
      type: "boolean",
      description: "isStopShown.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Inside a ChatComposer it defaults to disabled while the composer cannot send.",
    },
    {
      name: "onSend",
      type: "() => void",
      description: "Called when the user presses send.",
    },
    {
      name: "onStop",
      type: "() => void",
      description: "Called when the user presses stop during streaming.",
    },
    {
      name: "sendIcon",
      type: "IconName",
      description: "sendIcon.",
    },
    {
      name: "stopIcon",
      type: "IconName",
      description: "stopIcon.",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "accessibilityHint",
      type: "string",
      description: "What screen readers add after the send button's name, e.g. why it is disabled (\"Add someone to send\"). The send state only.",
    },
  ],
  examples: [
    {
      label: "Send, then stop",
      code: `
import {ChatSendButton} from '@astryxdesign/react-native';

<ChatSendButton
  isStopShown={false}
  onSend={handleSend}
  onStop={handleStop}
/>
`,
    },
    {
      label: "Custom glyphs",
      code: `
import {ChatSendButton, HStack} from '@astryxdesign/react-native';

<HStack
  gap={2}
>
  <ChatSendButton
    sendIcon="check"
    stopIcon="close"
    onSend={handleSend}
  />
  <ChatSendButton
    sendIcon="check"
    stopIcon="close"
    isStopShown
    onStop={handleStop}
  />
</HStack>
`,
    },
  ],
};
