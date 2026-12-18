// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Center aligns content to the middle of its container. Use it for empty states, loading screens, login forms, or any content that should sit in the center of the available space.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use a single-axis value only in horizontal writing, or after verifying the active writing mode. In vertical writing, the current implementation follows flex main/cross axes rather than the physical prop names.",
      },
      {
        guidance: true,
        description: "In horizontal writing, give Center height when using axis=\"vertical\"; centering needs available space on the selected flex axis.",
      },
      {
        guidance: true,
        description: "Use isInline to center small elements like icons or badges within a line of text without breaking the text flow.",
      },
      {
        guidance: true,
        description: "Keep semantic structure and accessible names on the content. Center is a layout-only container and does not add a role or label.",
      },
      {
        guidance: false,
        description: "Wrap large page sections in Center. Use Layout or AppShell for page-level structure.",
      },
      {
        guidance: false,
        description: "Use Center for horizontal lists of items. Use Stack with hAlign=\"center\" instead.",
      },
    ],
  },
  props: [
    {
      name: "axis",
      type: "'both' | 'horizontal' | 'vertical'",
      description: "Which Center mode to use. In horizontal writing, \"horizontal\" centers the flex main/inline axis and \"vertical\" centers the cross/block axis. In vertical writing, current single-axis behavior follows those logical flex axes rather than the physical names; \"both\" still centers both axes.",
      default: "'both'",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inner padding on all sides, using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Matches the padding prop on Stack, Card, LayoutContent, and LayoutPanel. Pass as a JSX number expression e.g. padding={3}.",
    },
    {
      name: "paddingInline",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical inline-axis padding, using the spacing scale. Overrides padding on the inline axis when both are set.",
    },
    {
      name: "paddingInlineStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical inline-start padding, using the spacing scale. Its resolved physical edge depends on writing mode and direction. Overrides paddingInline and padding on that edge only.",
    },
    {
      name: "paddingInlineEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical inline-end padding, using the spacing scale. Its resolved physical edge depends on writing mode and direction. Overrides paddingInline and padding on that edge only.",
    },
    {
      name: "paddingBlock",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical block-axis padding, using the spacing scale. Overrides padding on the block axis when both are set.",
    },
    {
      name: "paddingBlockStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical block-start padding, using the spacing scale. Its resolved physical edge depends on writing mode. Overrides paddingBlock and padding on that edge only.",
    },
    {
      name: "paddingBlockEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical block-end padding, using the spacing scale. Its resolved physical edge depends on writing mode. Overrides paddingBlock and padding on that edge only.",
    },
    {
      name: "isInline",
      type: "boolean",
      description: "Use inline-flex (useful for text/icons).",
      default: "false",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content to center.",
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
