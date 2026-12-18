// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Citation",
  displayName: "Citation",
  import: "@astryxdesign/react-native",
  group: "Citation",
  category: "Content",
  usage: {
    description: "Citations display inline references to external sources. Use them to attribute information within AI-generated responses, articles, or anywhere provenance and source links are needed.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The number badge sits beside a line of text, not raised inside it like the web's superscript: React Native text cannot hold a pressable view inline.",
    bestPractices: [
      {
        guidance: true,
        description: "Use the label variant when the source title adds meaningful context for the reader.",
      },
      {
        guidance: true,
        description: "Use the number variant for compact inline references within body text, like footnotes.",
      },
      {
        guidance: false,
        description: "Mix label and number variants in the same paragraph. Pick one style per context for visual consistency.",
      },
    ],
  },
  props: [
    {
      name: "source",
      type: "CitationSource",
      description: "The citation source object containing title, url, an optional image src, and an optional icon node. The url follows the shared navigation rule described on the Link `href` prop; rejected destinations leave the citation visible without navigation. Image src uses separate resource handling.",
      required: true,
    },
    {
      name: "number",
      type: "number",
      description: "The display index for this citation.",
      required: true,
    },
    {
      name: "variant",
      type: "'label' | 'number'",
      description: "Display style: a label chip showing the source title or a compact numbered badge.",
      default: "'label'",
    },
  ],
  examples: [
    {
      label: "Label chips after a claim",
      code: `
import {Citation, HStack, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <Text>Tokens resolve per theme and mode at runtime.</Text>
  <HStack gap={1} wrap="wrap">
    <Citation
      variant="label"
      source={{
        title: "Astryx Design",
        url: "https://example.com/astryx",
      }}
      number={1}
    />
    <Citation
      variant="label"
      source={{
        title: "React Native accessibility",
        url: "https://example.com/rn-a11y",
      }}
      number={2}
    />
    <Citation
      variant="label"
      source={{
        title: "A very long source title that is cut with an ellipsis at the chip width",
        url: "https://example.com/long",
      }}
      number={3}
    />
  </HStack>
</VStack>
`,
    },
    {
      label: "Numbered references",
      code: `
import {Citation, HStack, StackItem, Text} from '@astryxdesign/react-native';

<HStack
  gap={1}
>
  <StackItem size="fill">
    <Text>Screen readers read each control by name.</Text>
  </StackItem>
  <StackItem crossAlignSelf="end">
    <HStack gap={1}>
      <Citation
        variant="number"
        source={{
          title: "Astryx Design",
          url: "https://example.com/astryx",
        }}
        number={1}
      />
      <Citation
        variant="number"
        source={{
          title: "React Native accessibility",
          url: "https://example.com/rn-a11y",
        }}
        number={2}
      />
    </HStack>
  </StackItem>
</HStack>
`,
    },
  ],
};
