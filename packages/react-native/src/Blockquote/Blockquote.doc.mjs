// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "A quotation block with a rule on its inline-start edge and secondary text color. Use to highlight quoted content, testimonials, or excerpts. The rule and padding are logical, so they move to the right edge in right-to-left locales.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Not announced as a quotation and the attribution is not a distinct citation for screen readers: React Native has no blockquote or cite role, so both read as plain text in order.",
    bestPractices: [
      {
        guidance: true,
        description: "Use for quoted text, testimonials, or highlighted excerpts from external sources.",
      },
      {
        guidance: true,
        description: "Provide a cite prop when the source of the quote is known.",
      },
      {
        guidance: true,
        description: "Pass the source through cite rather than typing it into children, so it is drawn as the attribution, in supporting text below the quotation.",
      },
      {
        guidance: false,
        description: "Use for callout boxes or informational notes; use Banner for those.",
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
      description: "Content of the blockquote.",
      required: true,
    },
    {
      name: "cite",
      type: "React.ReactNode",
      description: "Optional attribution for the quote. Rendered in a <cite> element after the quoted content.",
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
