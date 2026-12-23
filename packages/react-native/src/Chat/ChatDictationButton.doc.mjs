// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatDictationButton",
  displayName: "Chat Dictation Button",
  import: "@astryxdesign/react-native",
  group: "Chat",
  category: "Chat",
  keywords: [
    "dictation",
    "microphone",
    "voice",
    "speech",
    "recording",
    "stt",
    "speech-to-text",
    "voice-input",
    "mic",
  ],
  usage: {
    description: "The voice-dictation toggle of the chat composer, in its unsupported form.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No speech runtime is bound: React Native core has no speech recognition and the library adds no dependency, so the dictation state (useChatDictation / useSpeechRecognition) is web-only and the button always renders core’s unsupported form (hidden by default, or disabled).\n- No listening state, volume bars, interim transcript or start/stop sounds.",
    bestPractices: [
      {
        guidance: true,
        description: "Core’s useChatDictation hook shows interim transcripts as ghost text in the composer input; it is not offered here, because no speech runtime is bound.",
      },
      {
        guidance: true,
        description: "Core’s useChatDictation offers hasSounds, audio feedback when dictation starts and stops; that hook is not offered here.",
      },
    ],
  },
  props: [
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "isHiddenWhenUnsupported",
      type: "boolean",
      description: "When true, renders nothing where dictation is unsupported (always, here).",
      default: "true",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
    },
  ],
  examples: [
    {
      label: "Unavailable, kept visible",
      code: `
import {ChatDictationButton} from '@astryxdesign/react-native';

<ChatDictationButton isHiddenWhenUnsupported={false} />
`,
    },
    {
      label: "Hidden when unsupported (the default)",
      code: `
import {ChatDictationButton, Text} from '@astryxdesign/react-native';

<>
  <ChatDictationButton />
  <Text
    type="supporting"
    color="secondary"
  >
    No dictation button is shown: no speech runtime is available.
  </Text>
</>
`,
    },
  ],
};
