// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Code marks short inline references such as function names, variables, file paths, and command-line flags. Use CodeBlock for standalone or multi-line snippets.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Inside a caller's React Native Text the code becomes a span of that text: its fill is drawn, but its padding and rounded corners are not (nested RN text has no box). The library's Text takes words only, so library examples set Code beside Text in a wrapping row.",
    bestPractices: [
      {
        guidance: true,
        description: "Use Code for short technical terms inside prose, such as a function name, prop, file path, or command-line flag.",
      },
      {
        guidance: true,
        description: "Set size to 'inherit' when inline code should match the surrounding text size and line height.",
      },
      {
        guidance: false,
        description: "Use Code for multi-line or standalone snippets. Use CodeBlock instead so readers get appropriate block formatting and syntax support.",
      },
      {
        guidance: false,
        description: "Use Code as an interactive copy or navigation control. Pair it with the appropriate Button or Link when an action is required.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "string",
      description: "The inline code content.",
      required: true,
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'inherit'",
      description: "Text color. Use 'inherit' to take the surrounding text color.",
      default: "'primary'",
    },
    {
      name: "size",
      type: "'inherit'",
      description: "Set to 'inherit' to take the surrounding font size and line height. Omit it to use the code type-scale size.",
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
