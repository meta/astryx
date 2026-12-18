// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "LayoutFooter",
  displayName: "Layout Footer",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "Bottom bar for action bars, pagination, and status bars.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- role is web-only and React Native has no landmark roles: label is read first as screen-reader-only text, not as a landmark name.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Footer content.",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "Border at top edge. When unset, the parent Layout's defaultHasDividers decides.",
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
