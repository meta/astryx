// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "VStack",
  displayName: "V Stack",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "A column of items with token spacing.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "gap.",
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
      name: "isScrollable",
      type: "boolean",
      description: "Makes the stack a scroll view.",
      default: "false",
    },
    {
      name: "hAlign",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "hAlign.",
      default: "'stretch'",
    },
    {
      name: "vAlign",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "vAlign.",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "Mirrors flexbox justifyContent.",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "Mirrors flexbox alignItems.",
    },
    {
      name: "wrap",
      type: "'nowrap' | 'wrap' | 'wrap-reverse'",
      description: "wrap.",
      default: "'nowrap'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Column with a gap",
      code: `
import {VStack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<VStack
  gap={3}
>
  <ExampleTile label="Profile" />
  <ExampleTile label="Notifications" />
  <ExampleTile label="Privacy" />
</VStack>
`,
    },
    {
      label: "Padded section",
      code: `
import {VStack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<VStack
  gap={2}
  padding={4}
  hAlign="start"
>
  <ExampleTile label="Short" />
  <ExampleTile label="A longer item" />
</VStack>
`,
    },
    {
      label: "justify and align aliases",
      code: `
import {VStack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<VStack
  gap={1}
  align="end"
  justify="start"
>
  <ExampleTile label="Total" />
  <ExampleTile label="1,204" />
</VStack>
`,
    },
  ],
};
