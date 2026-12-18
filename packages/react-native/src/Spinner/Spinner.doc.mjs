// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Spinner",
  displayName: "Spinner",
  import: "@astryxdesign/react-native",
  category: "Feedback & Status",
  keywords: [
    "spinner",
    "loader",
    "loading",
    "circular",
    "progress",
    "spin",
    "activity",
    "busy",
    "indeterminate",
    "circularprogress",
  ],
  usage: {
    description: "An animated loading indicator for processes with unknown duration, such as data fetching or form submission. Supports visible labels, multiple sizes, and a dark background variant. For content with known dimensions, use Skeleton instead.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide a meaningful label to describe what is loading for screen reader users.",
      },
      {
        guidance: true,
        description: "Use the \"onMedia\" shade when placed on dark or accent-colored backgrounds.",
      },
      {
        guidance: false,
        description: "Use for content areas with known dimensions; use Skeleton to preserve layout instead.",
      },
      {
        guidance: false,
        description: "Stack multiple spinners in the same view; use one to represent the overall loading state.",
      },
    ],
  },
  props: [
    {
      name: "size",
      type: "'sm' | 'md' | 'lg' | 'xl'",
      description: "Spinner size: ring diameter (10 dp, 14 dp, 18 dp, 28 dp).",
      default: "'md'",
    },
    {
      name: "shade",
      type: "'default' | 'onMedia' | 'subtle' | 'inherit'",
      description: "Color shade for light or dark backgrounds.",
      default: "'default'",
    },
    {
      name: "label",
      type: "string",
      description: "Visible content below the spinner. A string label names the indicator through aria-labelledby.",
    },
  ],
  examples: [
    {
      label: "Sizes",
      code: `
import {HStack, Spinner, Text, VStack} from '@astryxdesign/react-native';

<HStack
  gap={5}
  vAlign="end"
>
  <VStack gap={2} hAlign="center">
    <Spinner size="sm" />
    <Text type="supporting" color="secondary">sm</Text>
  </VStack>
  <VStack gap={2} hAlign="center">
    <Spinner size="md" />
    <Text type="supporting" color="secondary">md</Text>
  </VStack>
  <VStack gap={2} hAlign="center">
    <Spinner size="lg" />
    <Text type="supporting" color="secondary">lg</Text>
  </VStack>
  <VStack gap={2} hAlign="center">
    <Spinner size="xl" />
    <Text type="supporting" color="secondary">xl</Text>
  </VStack>
</HStack>
`,
    },
    {
      label: "On a dark surface",
      code: `
import {Spinner} from '@astryxdesign/react-native';

<Spinner shade="onMedia" size="lg" label="Uploading photo" />
`,
    },
  ],
};
