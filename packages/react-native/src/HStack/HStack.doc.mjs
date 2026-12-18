// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "HStack",
  displayName: "H Stack",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "Horizontal stack that arranges items along the inline axis: left to right in LTR, right to left in RTL. Supports polymorphic rendering.\n\nOn React Native (iOS and Android): it matches the web component.",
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
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "Horizontal (main-axis) alignment of items.",
    },
    {
      name: "vAlign",
      type: "'start' | 'center' | 'end' | 'stretch' | 'baseline'",
      description: "Vertical (cross-axis) alignment of items.",
      default: "'stretch'",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "Main-axis alignment alias for hAlign. Mirrors flexbox justifyContent. When hAlign is also set, hAlign wins.",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end' | 'stretch' | 'baseline'",
      description: "Cross-axis alignment alias for vAlign. Mirrors flexbox alignItems. When vAlign is also set, vAlign wins.",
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
