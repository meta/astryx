// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Layout",
  displayName: "Layout",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  keywords: [
    "layout",
    "container",
    "content",
    "flex",
    "box",
    "wrapper",
    "page",
    "regions",
  ],
  usage: {
    description: "Layout.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Give a region a label on the region component when a screen reader should name it, for example `<LayoutPanel label=\"Sections\">`.",
      },
    ],
  },
  props: [
    {
      name: "content",
      type: "React.ReactNode",
      description: "content.",
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "header.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "footer.",
    },
    {
      name: "start",
      type: "React.ReactNode",
      description: "start.",
    },
    {
      name: "end",
      type: "React.ReactNode",
      description: "end.",
    },
    {
      name: "height",
      type: "'fill' | 'auto'",
      description: "height.",
      default: "'fill'",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "padding.",
    },
    {
      name: "defaultHasDividers",
      type: "boolean",
      description: "defaultHasDividers.",
    },
  ],
  examples: [
    {
      label: "Page with a details panel inside AppShell",
      code: `
import {AppShell, Heading, Layout, LayoutContent, LayoutHeader, LayoutPanel, Text, VStack} from '@astryxdesign/react-native';

<AppShell
  sideNav={
    <VStack padding={3} gap={2}>
      <Text type="label" weight="semibold" color="primary">
        Orders
      </Text>
      <Text type="label" weight="normal" color="secondary">
        Customers
      </Text>
      <Text type="label" weight="normal" color="secondary">
        Settings
      </Text>
    </VStack>
  }
>
  <Layout
    header={
      <LayoutHeader hasDivider>
        <Heading level={1}>Orders</Heading>
      </LayoutHeader>
    }
    end={
      <LayoutPanel
        hasDivider
        width={96}
        label="Order details"
      >
        <VStack gap={1}>
          <Heading level={3}>Order 1042</Heading>
          <Text type="supporting" color="secondary">Shipped</Text>
          <Text type="supporting" color="secondary">3 items</Text>
          <Text type="supporting" color="secondary">$184</Text>
        </VStack>
      </LayoutPanel>
    }
    content={
      <LayoutContent>
        <VStack gap={2}>
          <Text color="secondary">1041</Text>
          <Text weight="semibold">1042</Text>
          <Text color="secondary">1043</Text>
        </VStack>
      </LayoutContent>
    }
  />
</AppShell>
`,
    },
    {
      label: "Navigation panel at the start",
      code: `
import {Heading, Layout, LayoutContent, LayoutHeader, LayoutPanel, Text, VStack} from '@astryxdesign/react-native';

<Layout
  defaultHasDividers
  header={
    <LayoutHeader>
      <Heading level={3}>Inbox</Heading>
    </LayoutHeader>
  }
  start={
    <LayoutPanel hasDivider width={112}>
      <VStack padding={3} gap={2}>
        <Text type="label" weight="semibold" color="primary">
          All
        </Text>
        <Text type="label" weight="normal" color="secondary">
          Unread
        </Text>
        <Text type="label" weight="normal" color="secondary">
          Flagged
        </Text>
      </VStack>
    </LayoutPanel>
  }
  content={
    <LayoutContent>
      <VStack gap={2}>
        <Text weight="semibold">Ada</Text>
        <Text>Sam</Text>
        <Text>Lee</Text>
      </VStack>
    </LayoutContent>
  }
/>
`,
    },
  ],
};
