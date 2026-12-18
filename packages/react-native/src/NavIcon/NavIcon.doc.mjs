// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "NavIcon is a circular icon container with an accent-colored background. Use it in navigation headers such as TopNavHeading and PageNavHeader to visually identify a section or application.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use in navigation headers to provide a recognizable visual anchor for the section.",
      },
      {
        guidance: true,
        description: "Pass an Icon or similarly sized icon component to ensure proper proportions.",
      },
      {
        guidance: false,
        description: "Use NavIcon for interactive purposes; it is a display-only container, not a button.",
      },
    ],
  },
  props: [
    {
      name: "icon",
      type: "React.ReactNode",
      description: "The icon element to render inside the circular background. Should be an Icon or similar icon component.",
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
