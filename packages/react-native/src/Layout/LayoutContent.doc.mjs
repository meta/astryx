// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "LayoutContent",
  displayName: "Layout Content",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "The main, scrollable area of a Layout.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- role is web-only and React Native has no landmark roles: label is read first as screen-reader-only text, not as a landmark name.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "padding.",
    },
    {
      name: "isScrollable",
      type: "boolean",
      description: "isScrollable.",
      default: "true",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read first as screen-reader-only text (React Native has no landmarks).",
    },
  ],
  examples: [
    {
      label: "Scrollable content between a header and the frame edge",
      code: `
import {Heading, Layout, LayoutContent, LayoutHeader, Text, VStack} from '@astryxdesign/react-native';

<Layout
  header={
    <LayoutHeader hasDivider>
      <Heading level={3}>Workspace</Heading>
    </LayoutHeader>
  }
  content={
    <LayoutContent>
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={4}>Overview</Heading>
          <Text color="secondary">
            Enough words in each section to make the content taller than the frame, so it scrolls.
          </Text>
        </VStack>
        <VStack gap={1}>
          <Heading level={4}>Activity</Heading>
          <Text color="secondary">
            Enough words in each section to make the content taller than the frame, so it scrolls.
          </Text>
        </VStack>
        <VStack gap={1}>
          <Heading level={4}>Members</Heading>
          <Text color="secondary">
            Enough words in each section to make the content taller than the frame, so it scrolls.
          </Text>
        </VStack>
        <VStack gap={1}>
          <Heading level={4}>Billing</Heading>
          <Text color="secondary">
            Enough words in each section to make the content taller than the frame, so it scrolls.
          </Text>
        </VStack>
        <VStack gap={1}>
          <Heading level={4}>Integrations</Heading>
          <Text color="secondary">
            Enough words in each section to make the content taller than the frame, so it scrolls.
          </Text>
        </VStack>
        <VStack gap={1}>
          <Heading level={4}>Audit log</Heading>
          <Text color="secondary">
            Enough words in each section to make the content taller than the frame, so it scrolls.
          </Text>
        </VStack>
      </VStack>
    </LayoutContent>
  }
/>
`,
    },
    {
      label: "A full-bleed divider reaches the content edges",
      code: `
import {Divider, Layout, LayoutContent, Text} from '@astryxdesign/react-native';

<Layout
  content={
    <LayoutContent padding={6}>
      <Text>Above</Text>
      <Divider isFullBleed />
      <Text>Below</Text>
    </LayoutContent>
  }
/>
`,
    },
  ],
};
