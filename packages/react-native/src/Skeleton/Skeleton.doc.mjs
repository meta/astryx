// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Skeleton",
  displayName: "Skeleton",
  import: "@astryxdesign/react-native",
  category: "Feedback & Status",
  keywords: [
    "skeleton",
    "placeholder",
    "loading",
    "shimmer",
    "pulse",
    "loader",
    "bone",
    "ghost",
    "preloader",
  ],
  usage: {
    description: "A pulsing placeholder in the shape of content that is loading.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- width/height take density-independent pixels only (omitted fills the parent, as core's '100%' default); core's CSS length strings ('50%', '2rem') are not offered.\n- The placeholder pulses its fill in place; core's moving shimmer and its exact delay/stagger constants are not reproduced (the stagger uses the theme's motion durations).",
    bestPractices: [],
  },
  props: [
    {
      name: "width",
      type: "number",
      description: "Width in dp; omitted fills the parent.",
    },
    {
      name: "height",
      type: "number",
      description: "Height in dp.",
    },
    {
      name: "radius",
      type: "'0' | '1' | '2' | '3' | '4' | 'none' | 'rounded'",
      description: "Native values: `0` is the web's `\"0\"`, `1` is the web's `\"1\"`, `2` is the web's `\"2\"`, `3` is the web's `\"3\"`, `4` is the web's `\"4\"`, `none` is the web's `\"none\"`, `rounded` is the web's `\"rounded\"`.",
      default: "'3'",
    },
    {
      name: "index",
      type: "number",
      description: "index.",
      default: "0",
    },
  ],
  examples: [
    {
      label: "Skeleton",
      code: `
import {Skeleton} from '@astryxdesign/react-native';

<Skeleton width={240} />
`,
    },
    {
      label: "Matching the content it stands in for",
      code: `
import {HStack, Skeleton, StackItem, VStack} from '@astryxdesign/react-native';

<HStack
  gap={3}
  vAlign="center"
>
  <Skeleton
    width={40}
    height={40}
    radius="rounded"
    index={0}
  />
  <StackItem size="fill">
    <VStack gap={2}>
      <Skeleton height={14} radius="1" index={1} />
      <Skeleton width={160} height={12} radius="1" index={2} />
    </VStack>
  </StackItem>
</HStack>
`,
    },
  ],
};
