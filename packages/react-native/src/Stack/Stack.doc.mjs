// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Stack",
  displayName: "Stack",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  keywords: [
    "stack",
    "hstack",
    "vstack",
    "flexbox",
    "flex",
    "spacing",
    "gap",
    "horizontal",
    "vertical",
    "row",
    "column",
  ],
  usage: {
    description: "Items in a row or a column with token spacing.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "direction",
      type: "'horizontal' | 'vertical'",
      description: "direction.",
      default: "'vertical'",
    },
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
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch'",
      description: "With direction='horizontal' it aligns along the main axis; with direction='vertical', across it.",
    },
    {
      name: "vAlign",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch'",
      description: "With direction='horizontal' it aligns across the main axis; with direction='vertical', along it.",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "justify.",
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
      label: "Vertical stack",
      code: `
import {Stack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  gap={2}
>
  <ExampleTile label="Inbox" />
  <ExampleTile label="Drafts" />
  <ExampleTile label="Archive" />
</Stack>
`,
    },
    {
      label: "Horizontal, spread and centred",
      code: `
import {Stack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  direction="horizontal"
  gap={2}
  padding={3}
  hAlign="between"
  vAlign="center"
>
  <ExampleTile label="Back" />
  <ExampleTile label="Title" />
  <ExampleTile label="Done" />
</Stack>
`,
    },
    {
      label: "justify and align aliases",
      code: `
import {Stack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  direction="horizontal"
  gap={2}
  padding={3}
  justify="end"
  align="start"
>
  <ExampleTile label="Cancel" />
  <ExampleTile label="Save" />
</Stack>
`,
    },
    {
      label: "Wrapping row",
      code: `
import {Stack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  direction="horizontal"
  gap={2}
  wrap="wrap"
>
  <ExampleTile label="Design" />
  <ExampleTile label="Engineering" />
  <ExampleTile label="Research" />
  <ExampleTile label="Marketing" />
  <ExampleTile label="Support" />
  <ExampleTile label="Operations" />
</Stack>
`,
    },
    {
      label: "Logical padding",
      code: `
import {Stack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  gap={1}
  padding={2}
  paddingInlineStart={6}
  paddingBlockEnd={4}
>
  <ExampleTile label="Indented start" />
  <ExampleTile label="Extra bottom" />
</Stack>
`,
    },
    {
      label: "Axis padding",
      code: `
import {Stack} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  gap={1}
  paddingInline={5}
  paddingBlock={1}
>
  <ExampleTile label="Inline 5" />
  <ExampleTile label="Block 1" />
</Stack>
`,
    },
  ],
};
