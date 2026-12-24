// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Citation",
  displayName: "Citation",
  import: "@astryxdesign/react-native",
  group: "Citation",
  category: "Content",
  usage: {
    description: "An inline reference to an external source.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The number badge sits beside a line of text, not raised inside it like the web's superscript: React Native text cannot hold a pressable view inline.",
    bestPractices: [],
  },
  props: [
    {
      name: "source",
      type: "CitationSource",
      description: "The citation source object containing title, url and an optional image src.",
      required: true,
    },
    {
      name: "number",
      type: "number",
      description: "number.",
      required: true,
    },
    {
      name: "variant",
      type: "'label' | 'number'",
      description: "variant.",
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
