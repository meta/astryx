// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatTokenizedText",
  displayName: "Chat Tokenized Text",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "A message string with serialized token values drawn as inline chips.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Custom-render tokens ({value, render}) are not offered: only the portable badge config is matched and drawn.\n- Chips are inline views inside one RN Text run: their baseline alignment and line wrapping are React Native’s inline-attachment layout (not measured against core).\n- The text run is one accessibility element whose label substitutes each token’s label for its value; the chips are not separate elements.",
    bestPractices: [],
  },
  props: [
    {
      name: "children",
      type: "string",
      description: "children.",
      required: true,
    },
    {
      name: "tokens",
      type: "ReadonlyArray<ChatComposerToken>",
      description: "Each token renders a Badge.",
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
