// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "HStack",
  displayName: "H Stack",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "A row of items with token spacing.\n\nOn React Native (iOS and Android): it matches the web component.",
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
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "hAlign.",
    },
    {
      name: "vAlign",
      type: "'start' | 'center' | 'end' | 'stretch' | 'baseline'",
      description: "vAlign.",
      default: "'stretch'",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "Mirrors flexbox justifyContent.",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end' | 'stretch' | 'baseline'",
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
      label: "Row with a gap",
      code: `
import {HStack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<HStack
  gap={2}
>
  <ExampleTile label="Bold" />
  <ExampleTile label="Italic" isTall />
  <ExampleTile label="Code" />
</HStack>
`,
    },
    {
      label: "Toolbar row",
      code: `
import {HStack, StackItem} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<HStack
  gap={2}
  padding={2}
  vAlign="center"
>
  <ExampleTile label="Menu" />
  <StackItem size="fill">
    <ExampleTile label="Search" />
  </StackItem>
  <ExampleTile label="Share" />
</HStack>
`,
    },
    {
      label: "Main-axis distribution",
      code: `
import {HStack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<HStack
  gap={1}
  hAlign="evenly"
>
  <ExampleTile label="A" />
  <ExampleTile label="Two" />
  <ExampleTile label="Three" />
</HStack>
`,
    },
    {
      label: "Wrapping tags",
      code: `
import {HStack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<HStack
  gap={2}
  wrap="wrap"
  paddingInline={3}
  paddingBlock={2}
>
  <ExampleTile label="Design" />
  <ExampleTile label="Engineering" />
  <ExampleTile label="Research" />
  <ExampleTile label="Marketing" />
  <ExampleTile label="Support" />
</HStack>
`,
    },
  ],
};
