// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Code",
  displayName: "Code",
  import: "@astryxdesign/react-native",
  group: "Code",
  category: "Content",
  keywords: [
    "inlinecode",
    "monospace",
  ],
  usage: {
    description: "A short inline code reference.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Inside a caller's React Native Text the code becomes a span of that text: its fill is drawn, but its padding and rounded corners are not (nested RN text has no box). The library's Text takes words only, so library examples set Code beside Text in a wrapping row.",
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
      name: "color",
      type: "'primary' | 'secondary' | 'inherit'",
      description: "color.",
      default: "'primary'",
    },
    {
      name: "size",
      type: "'inherit'",
      description: "size.",
    },
  ],
  examples: [
    {
      label: "Beside prose",
      code: `
import {Code, HStack, Text} from '@astryxdesign/react-native';

<HStack
  gap={1}
  vAlign="center"
  wrap="wrap"
>
  <Text>Read the theme with</Text>
  <Code>useAstryx()</Code>
  <Text>inside a component.</Text>
</HStack>
`,
    },
    {
      label: "Inherit an owner's colour and size",
      code: `
import {Blockquote, Code, HStack, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Code>npm test</Code>
  <Blockquote>
    <HStack gap={1} vAlign="center" wrap="wrap">
      <Text type="inherit" color="inherit">Run</Text>
      <Code color="inherit" size="inherit">npm test</Code>
    </HStack>
  </Blockquote>
</VStack>
`,
    },
  ],
};
