// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "An indeterminate loading ring with an optional visible label.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "size",
      type: "'sm' | 'md' | 'lg' | 'xl'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "shade",
      type: "'default' | 'onMedia' | 'subtle' | 'inherit'",
      description: "shade.",
      default: "'default'",
    },
    {
      name: "label",
      type: "string",
      description: "Visible text below the spinner; it names the indicator for screen readers.",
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
