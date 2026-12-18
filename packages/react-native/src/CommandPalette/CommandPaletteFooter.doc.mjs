// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CommandPaletteFooter",
  displayName: "Command Palette Footer",
  import: "@astryxdesign/react-native",
  group: "CommandPalette",
  category: "Overlay",
  usage: {
    description: "The palette's footer: default keyboard guidance or the caller's content.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The default key hints (arrows, Enter, Escape) are drawn only when React Native reports a hardware keyboard; React Native 0.88 core reports none, so a footer without children draws nothing on a device.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "When omitted, the default key hints are drawn only when React Native reports a hardware keyboard, so on a device the footer draws nothing.",
    },
  ],
  examples: [
    {
      label: "Custom footer",
      code: `
import {CommandPaletteFooter} from '@astryxdesign/react-native';

<CommandPaletteFooter children="6 commands" />
`,
    },
    {
      label: "Default guidance on touch",
      code: `
import {CommandPaletteFooter, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <CommandPaletteFooter />
  <Text type="supporting" color="secondary">
    The key hints above are hidden on touch.
  </Text>
</VStack>
`,
    },
  ],
};
