// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "LayoutFooter",
  displayName: "Layout Footer",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "The bottom bar of a Layout: action bars, pagination, status.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- role is web-only and React Native has no landmark roles: label is read first as screen-reader-only text, not as a landmark name.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "hasDivider.",
      default: "false",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read first as screen-reader-only text (React Native has no landmarks).",
    },
  ],
  examples: [
    {
      label: "Status footer with a divider",
      code: `
import {Layout, LayoutContent, LayoutFooter, Text} from '@astryxdesign/react-native';

<Layout
  content={
    <LayoutContent>
      <Text color="secondary">Main content area</Text>
    </LayoutContent>
  }
  footer={
    <LayoutFooter hasDivider>
      Footer content: status bar or actions
    </LayoutFooter>
  }
/>
`,
    },
    {
      label: "Action bar",
      code: `
import {Button, HStack, Layout, LayoutContent, LayoutFooter, Text} from '@astryxdesign/react-native';

<Layout
  content={
    <LayoutContent>
      <Text color="secondary">Main content area</Text>
    </LayoutContent>
  }
  footer={
    <LayoutFooter hasDivider>
      <HStack gap={2} hAlign="end">
        <Button label="Cancel" variant="secondary" />
        <Button label="Save" variant="primary" />
      </HStack>
    </LayoutFooter>
  }
/>
`,
    },
  ],
};
