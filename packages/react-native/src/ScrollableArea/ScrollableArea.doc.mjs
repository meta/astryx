// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Provides a native scroll viewport and a real observed content box. Scrolling applies only to a requested axis whose content actually overflows.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- overscroll='contain' behaves like 'allow': iOS scroll views never hand a drag to an ancestor at their edge, and on Android React Native exposes no switch that stops the hand-off without stopping the inner scroll.\n- stickyContainment has no effect: the library has no Sticky positioning yet (React Native's stickyHeaderIndices belongs to the scroll view's direct children).\n- role (group/region) is web-only and React Native has no landmark: while the content overflows, label is read as a leading screen-reader-only text, not as the name of a focusable viewport; the viewport is not added to a keyboard focus order.",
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
        description: "Choose `inline`, `block`, or `both` from content intent; the component maps the logical axes through writing mode and direction.",
      },
      {
        guidance: true,
        description: "Keep the default `overscroll=\"allow\"` for nested areas unless the interaction deliberately needs containment.",
      },
      {
        guidance: true,
        description: "Use `useScrollableArea` instead when a component already owns both a viewport and a suitable content box, or when children must stay direct children of your own layout.",
      },
      {
        guidance: true,
        description: "ScrollableArea owns one content box, at least as large as the viewport. Inline and both-axis modes size the content to its natural width, so it can be wider than the viewport.",
      },
      {
        guidance: true,
        description: "Use logical padding props on the content box so nested full-bleed components receive the same inset geometry.",
      },
      {
        guidance: true,
        description: "Set `isFullBleed` only when the viewport itself should reach an ancestor container edge; it is off by default.",
      },
      {
        guidance: true,
        description: "Set `stickyContainment=\"always\"` only when a fitting viewport should intentionally remain a Sticky boundary.",
      },
      {
        guidance: false,
        description: "Hide the native scrollbar without another visible and operable overflow affordance.",
      },
      {
        guidance: false,
        description: "Add another overflow wrapper around ScrollableArea; one native viewport should own scrolling.",
      },
    ],
  },
  props: [
    {
      name: "axis",
      type: "'inline' | 'block' | 'both'",
      description: "Logical axis or axes where native scrolling is allowed.",
      default: "'block'",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible name for the viewport when it becomes keyboard scrollable.",
      required: true,
    },
    {
      name: "overscroll",
      type: "'allow' | 'contain'",
      description: "Whether effective axes continue scrolling an ancestor at their edge.",
      default: "'allow'",
    },
    {
      name: "stickyContainment",
      type: "'whenScrollable' | 'always'",
      description: "Whether fitting content passes Sticky ownership to an outer container or deliberately keeps this viewport as the CSS Sticky boundary.",
      default: "'whenScrollable'",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Content padding on every logical edge; publishes matching inset geometry.",
      default: "0",
    },
    {
      name: "paddingInline",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical inline-axis content padding; overrides `padding` on that axis.",
    },
    {
      name: "paddingInlineStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical inline-start content padding; overrides broader padding values.",
    },
    {
      name: "paddingInlineEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical inline-end content padding; overrides broader padding values.",
    },
    {
      name: "paddingBlock",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical block-axis content padding; overrides `padding` on that axis.",
    },
    {
      name: "paddingBlockStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical block-start content padding; overrides broader padding values.",
    },
    {
      name: "paddingBlockEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Logical block-end content padding; overrides broader padding values.",
    },
    {
      name: "isFullBleed",
      type: "boolean",
      description: "Lets the viewport escape inherited container padding without changing content padding.",
      default: "false",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content rendered inside the observed content box.",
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
