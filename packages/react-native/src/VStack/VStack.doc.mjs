// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "VStack",
  displayName: "V Stack",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "Vertical stack for arranging items top-to-bottom. Supports polymorphic rendering.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Spacing step (number literal): 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Pass as a JSX number expression e.g. gap={4}, NOT a string like gap=\"4\".",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inner padding on all sides, using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Matches the padding prop on Card, LayoutContent, and LayoutPanel. Pass as a JSX number expression e.g. padding={3}.",
    },
    {
      name: "paddingInline",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inline (horizontal) padding, using the spacing scale. Overrides padding on the inline axis when both are set.",
    },
    {
      name: "paddingInlineStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inline-start padding, using the spacing scale (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only.",
    },
    {
      name: "paddingInlineEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inline-end padding, using the spacing scale (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only.",
    },
    {
      name: "paddingBlock",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Block (vertical) padding, using the spacing scale. Overrides padding on the block axis when both are set.",
    },
    {
      name: "paddingBlockStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.",
    },
    {
      name: "paddingBlockEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.",
    },
    {
      name: "isScrollable",
      type: "boolean",
      description: "Enables scrollable overflow (overflow: auto). Matches isScrollable on LayoutContent and LayoutPanel.",
      default: "false",
    },
    {
      name: "hAlign",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "Horizontal (cross-axis) alignment of items.",
      default: "'stretch'",
    },
    {
      name: "vAlign",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "Vertical (main-axis) alignment of items.",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "Main-axis alignment alias for vAlign. Mirrors flexbox justifyContent.",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "Cross-axis alignment alias for hAlign. Mirrors flexbox alignItems.",
    },
    {
      name: "wrap",
      type: "'nowrap' | 'wrap' | 'wrap-reverse'",
      description: "Flex wrap behavior.",
      default: "'nowrap'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Stack content.",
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
