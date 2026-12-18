// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatTokenizedText",
  displayName: "Chat Tokenized Text",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Use ChatTokenizedText inside a chat message when stored plain text contains serialized token values that should be projected as inline badges or caller-rendered token content. Unmatched text is preserved exactly and empty token values are ignored so rendering always finishes.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Custom-render tokens ({value, render}) are not offered: only the portable badge config is matched and drawn.\n- Chips are inline views inside one RN Text run: their baseline alignment and line wrapping are React Native’s inline-attachment layout (not measured against core).\n- The text run is one accessibility element whose label substitutes each token’s label for its value; the chips are not separate elements.",
    bestPractices: [
      {
        guidance: true,
        description: "Reuse the same token definitions for composer insertion and message rendering so serialized values and visible labels stay aligned.",
      },
      {
        guidance: true,
        description: "Use non-empty, stable serialized values so every definition identifies real message text.",
      },
      {
        guidance: false,
        description: "Use token labels as a substitute for the surrounding message text; the complete message must remain understandable in reading order.",
      },
      {
        guidance: false,
        description: "Put component-owned interaction or accessibility behavior inside a custom token renderer; custom token content remains caller owned.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "string",
      description: "The plain text message containing serialized token values. Patterns matching a token's value are replaced with inline token content.",
      required: true,
    },
    {
      name: "tokens",
      type: "ReadonlyArray<ChatComposerToken>",
      description: "Token definitions using the same type as composer input. Each non-empty value is matched literally. Empty values are ignored. Structured tokens render a Badge, while custom tokens render caller content.",
    },
  ],
  examples: [
    {
      label: "Mentions, commands and tags",
      code: `
import {ChatTokenizedText} from '@astryxdesign/react-native';

<ChatTokenizedText
  children="Ask @astryx to /summarize the #design review notes."
  tokens={[{"value":"@astryx","label":"@Astryx","variant":"blue"},{"value":"/summarize","label":"/summarize","variant":"purple"},{"value":"#design","label":"#design","variant":"green"}]}
/>
`,
    },
    {
      label: "Plain text when nothing matches",
      code: `
import {ChatTokenizedText} from '@astryxdesign/react-native';

<ChatTokenizedText
  children="No tokens here: the message is shown exactly as stored."
/>
`,
    },
  ],
};
