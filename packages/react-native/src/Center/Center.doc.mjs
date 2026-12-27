// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Center",
  displayName: "Center",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  keywords: [
    "center",
    "centered",
    "centering",
    "align",
    "alignment",
    "justify",
    "flexbox",
    "middle",
  ],
  usage: {
    description: "Centres its content on one or both axes.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "axis",
      type: "'both' | 'horizontal' | 'vertical'",
      description: "axis.",
      default: "'both'",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "padding.",
    },
    {
      name: "paddingInline",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingInline.",
    },
    {
      name: "paddingInlineStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingInlineStart.",
    },
    {
      name: "paddingInlineEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingInlineEnd.",
    },
    {
      name: "paddingBlock",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingBlock.",
    },
    {
      name: "paddingBlockStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingBlockStart.",
    },
    {
      name: "paddingBlockEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingBlockEnd.",
    },
    {
      name: "isInline",
      type: "boolean",
      description: "isInline.",
      default: "false",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Centred content",
      code: `
import {Center} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<Center
  padding={6}
>
  <SampleTile label="Centred" />
</Center>
`,
    },
    {
      label: "Items of different heights",
      code: `
import {Center, Heading, Text} from '@astryxdesign/react-native';

<Center
  padding={4}
>
  <Heading level={1}>Tall</Heading>
  <Text type="supporting">{' and short'}</Text>
</Center>
`,
    },
    {
      label: "Empty state",
      code: `
import {Center, Heading, Text, VStack} from '@astryxdesign/react-native';

<Center
  padding={8}
>
  <VStack gap={2} hAlign="center">
    <Heading level={3}>No messages</Heading>
    <Text color="secondary">
      New conversations show up here.
    </Text>
  </VStack>
</Center>
`,
    },
    {
      label: "Logical padding",
      code: `
import {Center} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<Center
  padding={2}
  paddingInline={4}
  paddingInlineStart={10}
  paddingBlock={3}
  paddingBlockStart={1}
  paddingBlockEnd={6}
  paddingInlineEnd={0.5}
>
  <SampleTile label="Offset" />
</Center>
`,
    },
  ],
};
