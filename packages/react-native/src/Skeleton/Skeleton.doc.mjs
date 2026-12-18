// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "An animated shimmer placeholder that previews the shape of content while it loads. Use it to build loading screens that match the layout of the real content. For content with unknown dimensions, use Spinner instead.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- width/height take density-independent pixels only (omitted fills the parent, as core's '100%' default); core's CSS length strings ('50%', '2rem') are not offered.\n- The placeholder pulses its fill in place; core's moving shimmer and its exact delay/stagger constants are not reproduced (the stagger uses the theme's motion durations).",
    bestPractices: [
      {
        guidance: true,
        description: "Match the size and shape of the content being loaded to create a realistic placeholder.",
      },
      {
        guidance: true,
        description: "Stagger multiple skeletons with the `index` prop for a natural wave animation.",
      },
      {
        guidance: false,
        description: "Use when the content dimensions are unknown; use Spinner instead.",
      },
      {
        guidance: false,
        description: "Combine with a Spinner on the same content area; pick one loading pattern.",
      },
      {
        guidance: false,
        description: "Show skeletons indefinitely; if loading takes too long, show an error or empty state instead.",
      },
    ],
  },
  props: [
    {
      name: "width",
      type: "number",
      description: "Width in dp; omitted fills the parent.",
      default: "'100%'",
    },
    {
      name: "height",
      type: "number",
      description: "Height in dp.",
      default: "'100%'",
    },
    {
      name: "radius",
      type: "'0' | '1' | '2' | '3' | '4' | 'none' | 'rounded'",
      description: "Border radius using design token scale. Use none for sharp corners, rounded for fully rounded (avatars, pills, circles). Native values: `0` is the web's `\"0\"`, `1` is the web's `\"1\"`, `2` is the web's `\"2\"`, `3` is the web's `\"3\"`, `4` is the web's `\"4\"`, `none` is the web's `\"none\"`, `rounded` is the web's `\"rounded\"`.",
      default: "3",
    },
    {
      name: "index",
      type: "number",
      description: "Index for staggered animation timing. For element at index n, animation starts at DELAY_TIME + (STAGGER_TIME × n).",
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
