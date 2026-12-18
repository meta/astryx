// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Blockquote",
  displayName: "Blockquote",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "blockquote",
    "quote",
    "citation",
    "pullquote",
    "quotation",
    "cite",
    "excerpt",
  ],
  usage: {
    description: "A quotation with a rule on its inline-start edge and an optional attribution.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Not announced as a quotation and the attribution is not a distinct citation for screen readers: React Native has no blockquote or cite role, so both read as plain text in order.",
    bestPractices: [
      {
        guidance: true,
        description: "Pass the source through cite rather than typing it into children, so it is drawn as the attribution, in supporting text below the quotation.",
      },
      {
        guidance: false,
        description: "Put the attribution inside the quoted children; pass it as cite instead, which draws it as the attribution.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "cite",
      type: "React.ReactNode",
      description: "Shown after the quoted content.",
    },
  ],
  examples: [
    {
      label: "Parts inside the quotation",
      code: `
import {Blockquote, Code, HStack, Text} from '@astryxdesign/react-native';

<Blockquote
  cite="Release notes, 0.7"
>
  <HStack gap={1} vAlign="center" wrap="wrap">
    <Text type="inherit" color="inherit">
      Icon names such as
    </Text>
    <Code color="inherit">chevronDown</Code>
  </HStack>
</Blockquote>
`,
    },
  ],
};
