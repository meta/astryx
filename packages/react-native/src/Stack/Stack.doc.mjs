// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Stack arranges items in a row or column with consistent spacing. Use the gap prop to control the space between items.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use the gap prop for spacing between items; don't add margins manually.",
      },
      {
        guidance: true,
        description: "Use StackItem with size=\"fill\" to make one item stretch and fill the leftover space.",
      },
      {
        guidance: false,
        description: "Nest stacks inside stacks; try wrap=\"wrap\" first to let items flow to the next line.",
      },
    ],
  },
  props: [
    {
      name: "direction",
      type: "'horizontal' | 'vertical'",
      description: "Direction of the stack layout. 'horizontal' flows items along the inline axis, left to right in LTR and right to left in RTL (like HStack), 'vertical' flows top-to-bottom (like VStack). Note: the value is 'horizontal', NOT 'row'.",
      default: "'vertical'",
    },
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Spacing step (number literal): 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Pass as a JSX number expression e.g. gap={4}, NOT a string like gap=\"4\".",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inner padding on all sides, using the spacing scale. Pass as a JSX number expression e.g. padding={3}.",
    },
    {
      name: "paddingInline",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inline (horizontal) padding. Overrides padding on the inline axis when both are set.",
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
      description: "Block (vertical) padding. Overrides padding on the block axis when both are set.",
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
      description: "Enables scrollable overflow (overflow: auto).",
      default: "false",
    },
    {
      name: "hAlign",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch'",
      description: "Horizontal alignment. With direction='horizontal' it aligns along the main axis; with direction='vertical', across it.",
    },
    {
      name: "vAlign",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch'",
      description: "Vertical alignment. With direction='horizontal' it aligns across the main axis; with direction='vertical', along it.",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
      description: "Main-axis alignment alias. Resolves to hAlign (horizontal) or vAlign (vertical). Note: use 'between', NOT 'space-between'.",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "Cross-axis alignment alias. Mirrors flexbox alignItems.",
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
