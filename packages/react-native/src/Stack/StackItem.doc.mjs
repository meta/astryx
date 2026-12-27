// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "StackItem",
  displayName: "Stack Item",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "One child of a stack that changes how it takes space.\n\nOn React Native (iOS and Android): it matches the web component.\n\nDifferences from the web component:\n- Not offered here: `aria-label`, `div`, `span item` (web only).",
  },
  props: [
    {
      name: "size",
      type: "'static' | 'fill'",
      description: "size.",
      default: "'static'",
    },
    {
      name: "isScrollable",
      type: "boolean",
      description: "Makes the item a scroll view.",
      default: "false",
    },
    {
      name: "crossAlignSelf",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "crossAlignSelf.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Fill between fixed items",
      code: `
import {Stack, StackItem} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  direction="horizontal"
  gap={2}
  vAlign="center"
>
  <ExampleTile label="Start" />
  <StackItem size="fill">
    <ExampleTile label="Takes the remaining space" />
  </StackItem>
  <ExampleTile label="End" />
</Stack>
`,
    },
    {
      label: "Item-level cross alignment",
      code: `
import {Stack, StackItem} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  gap={2}
  hAlign="start"
>
  <ExampleTile label="Starts" />
  <StackItem crossAlignSelf="end">
    <ExampleTile label="Overrides the stack" />
  </StackItem>
</Stack>
`,
    },
    {
      label: "Scrollable fill region",
      code: `
import {Stack, StackItem} from '@astryxdesign/react-native';

// ExampleTile is a placeholder box the doc site draws, not a library component.
<Stack
  gap={2}
>
  <ExampleTile label="Header" />
  <StackItem size="fill" isScrollable>
    <Stack gap={1}>
      <ExampleTile label="One" />
      <ExampleTile label="Two" />
      <ExampleTile label="Three" />
      <ExampleTile label="Four" />
      <ExampleTile label="Five" />
    </Stack>
  </StackItem>
</Stack>
`,
    },
  ],
};
