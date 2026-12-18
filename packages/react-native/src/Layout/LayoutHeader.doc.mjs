// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "LayoutHeader",
  displayName: "Layout Header",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  keywords: [
    "pageheader",
    "appheader",
    "header",
  ],
  usage: {
    description: "Top bar for page titles, app bars, and toolbars.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- role is web-only and React Native has no landmark roles: label is read first as screen-reader-only text, not as a landmark name.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Header content.",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "Border at bottom edge. When unset, the parent Layout's defaultHasDividers decides.",
      default: "false",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read first as screen-reader-only text (React Native has no landmarks).",
    },
    {
      name: "paddingBlockEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Block-end (bottom) padding, using the spacing scale. paddingBlockEnd={0} docks the last child on the header bottom edge.",
    },
  ],
  examples: [
    {
      label: "Page title with a divider",
      code: `
import {Layout, LayoutContent, LayoutHeader, Text} from '@astryxdesign/react-native';

<Layout
  header={<LayoutHeader hasDivider>Page Title</LayoutHeader>}
  content={
    <LayoutContent>
      <Text color="secondary">Main content area</Text>
    </LayoutContent>
  }
/>
`,
    },
    {
      label: "Title and actions",
      code: `
import {HStack, Heading, Layout, LayoutContent, LayoutHeader, Text} from '@astryxdesign/react-native';

<Layout
  header={
    <LayoutHeader hasDivider>
      <HStack hAlign="between" vAlign="center">
        <Heading level={3}>Projects</Heading>
        <Text color="accent">New</Text>
      </HStack>
    </LayoutHeader>
  }
  content={
    <LayoutContent>
      <Text color="secondary">Main content area</Text>
    </LayoutContent>
  }
/>
`,
    },
  ],
};
