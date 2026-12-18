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
    description: "Layout is a general five-slot primitive for arranging header, start, content, end, and footer regions within a page or bounded container. AppShell owns the page shell and app-wide navigation behavior; use HStack or VStack for simple directional stacking.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use Layout when content needs named header, start, content, end, or footer regions.",
      },
      {
        guidance: true,
        description: "Use HStack and VStack for simple directional stacking within a content area.",
      },
      {
        guidance: true,
        description: "Hide a region by passing `false`, `null`, or `undefined` to its slot, for example `isOpen && <LayoutPanel />`. The slot counts as empty, so the neighbouring regions move out to the layout edge.",
      },
      {
        guidance: true,
        description: "Give a region a label on the region component when a screen reader should name it, for example `<LayoutPanel label=\"Sections\">`. Layout adds no role or name.",
      },
      {
        guidance: false,
        description: "Use Layout for simple stacking layouts; use HStack or VStack instead.",
      },
      {
        guidance: false,
        description: "Use Layout as the page shell or for app-wide navigation; use AppShell for that responsibility.",
      },
    ],
  },
  props: [
    {
      name: "content",
      type: "React.ReactNode",
      description: "Content slot (center). Accepts any ReactNode; use LayoutContent when a content region is needed. Children passed to `<Layout>` render here too: `<Layout>{main}</Layout>` is shorthand for `<Layout content={main} />`.",
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "Header slot. Accepts any ReactNode; use LayoutHeader when a header region is needed.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "Footer slot. Accepts any ReactNode; use LayoutFooter when a footer region is needed.",
    },
    {
      name: "start",
      type: "React.ReactNode",
      description: "Logical-start slot (left in LTR). Accepts any ReactNode; use LayoutPanel when a panel region is needed.",
    },
    {
      name: "end",
      type: "React.ReactNode",
      description: "Logical-end slot (right in LTR). Accepts any ReactNode; use LayoutPanel when a panel region is needed.",
    },
    {
      name: "height",
      type: "'fill' | 'auto'",
      description: "Height behavior: fill the container's height or grow with content. Fill needs a container with a set height, such as AppShell's content area; under an app root with no height, the layout grows with its content.",
      default: "'fill'",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Padding at the layout's outer edges using the spacing scale. Applies to this Layout's own header, footer, panels, and content. A nested Layout does not inherit it: without `padding`, its regions use the enclosing Card, Section, or Dialog padding, or the default inset (spacing 4). That keeps a page Layout inside AppShell inset even though AppShell's own regions are full bleed.",
    },
    {
      name: "defaultHasDividers",
      type: "boolean",
      description: "Default divider visibility for LayoutHeader and LayoutFooter children. Headers and footers that don't pass `hasDivider` use this value; when unset, nested layouts inherit from their parent context.",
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
