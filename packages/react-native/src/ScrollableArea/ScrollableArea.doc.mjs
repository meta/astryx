// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ScrollableArea",
  displayName: "Scrollable Area",
  import: "@astryxdesign/react-native",
  category: "Layout",
  keywords: [
    "scroll",
    "overflow",
    "viewport",
    "logical axis",
    "keyboard",
    "overscroll",
    "sticky",
    "scrollbar",
    "padding",
    "full bleed",
    "scrollarea",
    "scrollview",
  ],
  usage: {
    description: "A native scroll viewport on one or both logical axes.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- overscroll='contain' behaves like 'allow': iOS scroll views never hand a drag to an ancestor at their edge, and on Android React Native exposes no switch that stops the hand-off without stopping the inner scroll.\n- stickyContainment has no effect: the library has no Sticky positioning yet (React Native's stickyHeaderIndices belongs to the scroll view's direct children).\n- role (group/region) is web-only and React Native has no landmark: while the content overflows, label is read as a leading screen-reader-only text, not as the name of a focusable viewport; the viewport is not added to a keyboard focus order.\n- Not offered here: `useScrollableArea` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Give every area a concise label that identifies the content screen-reader users will scroll.",
      },
      {
        guidance: true,
        description: "Give an ordinary scroll container no label; label the area only when a screen reader should name it.",
      },
      {
        guidance: true,
        description: "ScrollableArea owns one content box, at least as large as the viewport. Inline and both-axis modes size the content to its natural width, so it can be wider than the viewport.",
      },
      {
        guidance: true,
        description: "Leave `stickyContainment` unset: it has no effect here (the library has no Sticky positioning yet).",
      },
    ],
  },
  props: [
    {
      name: "axis",
      type: "'inline' | 'block' | 'both'",
      description: "axis.",
      default: "'block'",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible name of the viewport: while the content overflows, it is read first as screen-reader-only text.",
      required: true,
    },
    {
      name: "overscroll",
      type: "'allow' | 'contain'",
      description: "Accepted, and 'contain' behaves like 'allow' here: an iOS scroll view never hands a drag to an ancestor at its edge, and on Android React Native has no switch that stops the hand-off.",
      default: "'allow'",
    },
    {
      name: "stickyContainment",
      type: "'whenScrollable' | 'always'",
      description: "Accepted and has no effect here: the library has no Sticky positioning yet.",
      default: "'whenScrollable'",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "padding.",
      default: "0",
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
      name: "isFullBleed",
      type: "boolean",
      description: "isFullBleed.",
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
      label: "A list taller than its viewport",
      code: `
import {ScrollableArea, VStack} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<ScrollableArea
  label="Settings"
  axis="block"
  padding={2}
>
  <VStack gap={1}>
    <SampleTile label="Wi-Fi" />
    <SampleTile label="Bluetooth" />
    <SampleTile label="Cellular" />
    {/* …and 9 more SampleTile like these */}
  </VStack>
</ScrollableArea>
`,
    },
    {
      label: "Inline scrolling",
      code: `
import {HStack, ScrollableArea} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<ScrollableArea
  label="Settings shortcuts"
  axis="inline"
  paddingBlock={2}
  paddingInline={3}
>
  <HStack gap={1}>
    <SampleTile label="Wi-Fi" />
    <SampleTile label="Bluetooth" />
    <SampleTile label="Cellular" />
    {/* …and 9 more SampleTile like these */}
  </HStack>
</ScrollableArea>
`,
    },
    {
      label: "Both axes",
      code: `
import {HStack, ScrollableArea, VStack} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<ScrollableArea
  label="Wide table"
  axis="both"
  paddingInlineStart={2}
  paddingInlineEnd={4}
  paddingBlockStart={1}
  paddingBlockEnd={3}
>
  <VStack gap={1}>
    <HStack gap={1}>
      <SampleTile label="Mon 8:00" />
      <SampleTile label="Mon 9:00" />
      <SampleTile label="Mon 10:00" />
      {/* …and 7 more SampleTile like these */}
    </HStack>
    <HStack gap={1}>
      <SampleTile label="Tue 8:00" />
      <SampleTile label="Tue 9:00" />
      <SampleTile label="Tue 10:00" />
      {/* …and 7 more SampleTile like these */}
    </HStack>
    <HStack gap={1}>
      <SampleTile label="Wed 8:00" />
      <SampleTile label="Wed 9:00" />
      <SampleTile label="Wed 10:00" />
      {/* …and 7 more SampleTile like these */}
    </HStack>
    {/* …and 4 more HStack like these */}
  </VStack>
</ScrollableArea>
`,
    },
    {
      label: "Full bleed inside a section",
      code: `
import {Button, HStack, Heading, ScrollableArea, Section, VStack} from '@astryxdesign/react-native';

<Section
  variant="muted"
>
  <VStack gap={2}>
    <Heading level={4}>Shortcuts</Heading>
    <ScrollableArea
      label="Shortcuts"
      axis="inline"
      isFullBleed
      paddingInline={4}
    >
      <HStack gap={2}>
        <Button label="Wi-Fi" variant="secondary" size="sm" />
        <Button
          label="Bluetooth"
          variant="secondary"
          size="sm"
        />
        <Button
          label="Cellular"
          variant="secondary"
          size="sm"
        />
        {/* …and 9 more Button like these */}
      </HStack>
    </ScrollableArea>
  </VStack>
</Section>
`,
    },
  ],
};
