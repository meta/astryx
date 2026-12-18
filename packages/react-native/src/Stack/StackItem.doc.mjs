// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "StackItem",
  displayName: "Stack Item",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "Stack item for controlling individual item behavior within a stack. Supports polymorphic rendering.\n\nOn React Native (iOS and Android): it matches the web component.\n\nDifferences from the web component:\n- Not offered here: `aria-label`, `div`, `span item` (web only).",
  },
  props: [
    {
      name: "size",
      type: "'static' | 'fill'",
      description: "Flex grow behavior: static keeps natural size, fill expands to consume remaining space.",
      default: "'static'",
    },
    {
      name: "isScrollable",
      type: "boolean",
      description: "Enables scrollable overflow (overflow: auto). StackItem already applies the flex min-height/min-width reset, so <StackItem size=\"fill\" isScrollable> is a complete scroll region. Matches isScrollable on LayoutContent and LayoutPanel.",
      default: "false",
    },
    {
      name: "crossAlignSelf",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "Override the cross-axis alignment for this individual item, ignoring the parent stack alignment.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Item content.",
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
