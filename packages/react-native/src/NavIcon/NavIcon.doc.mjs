// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "NavIcon",
  displayName: "Nav Icon",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  keywords: [
    "navicon",
    "iconbutton",
    "toolbar icon",
    "appbar icon",
    "nav button",
  ],
  usage: {
    description: "A circular accent badge around an icon that identifies a section or app.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "icon",
      type: "React.ReactNode",
      description: "icon.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Beside an app name",
      code: `
import {HStack, Icon, NavIcon, Text} from '@astryxdesign/react-native';

<HStack
  gap={2}
  vAlign="center"
>
  <NavIcon icon={<Icon icon="wrench" />} />
  <Text weight="semibold">Acme Console</Text>
</HStack>
`,
    },
  ],
};
