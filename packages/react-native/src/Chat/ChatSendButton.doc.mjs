// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatSendButton",
  displayName: "Chat Send Button",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Use ChatSendButton as ChatComposer’s send control when the action should switch between sending and stopping. Inside ChatComposer it reads readiness, streaming state, and action callbacks from context; standalone usage supplies those values explicitly.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Place ChatSendButton inside ChatComposer when its readiness and send or stop lifecycle should follow composer context.",
      },
      {
        guidance: true,
        description: "For standalone use, provide the state and matching onSend or onStop callback explicitly.",
      },
      {
        guidance: true,
        description: "Keep the translated Send or Stop accessible name intact when supplying custom icon artwork; the icon is decorative and must not be the only name source.",
      },
      {
        guidance: false,
        description: "Do not render the stop state without a working onStop callback from props or ChatComposer context.",
      },
      {
        guidance: false,
        description: "Do not expect isDisabled to disable the stop action; it applies only to the send state.",
      },
    ],
  },
  props: [
    {
      name: "isStopShown",
      type: "boolean",
      description: "Whether the stop button is shown. Defaults to context value.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the send button is disabled. Inside a ChatComposer it defaults to disabled while the composer cannot send.",
    },
    {
      name: "onSend",
      type: "() => void",
      description: "Called when the user presses send. Defaults to context onSubmit.",
    },
    {
      name: "onStop",
      type: "() => void",
      description: "Called when the user presses stop during streaming. Defaults to context onStop.",
    },
    {
      name: "sendIcon",
      type: "IconName",
      description: "Custom icon for the send state. Defaults to arrowUp from icon registry.",
    },
    {
      name: "stopIcon",
      type: "IconName",
      description: "Custom icon for the stop state. Defaults to stop from icon registry.",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "Button size.",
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
