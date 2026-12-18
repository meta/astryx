// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CommandPaletteEmpty",
  displayName: "Command Palette Empty",
  import: "@astryxdesign/react-native",
  group: "CommandPalette",
  category: "Overlay",
  usage: {
    description: "The message shown when there are no results.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- iOS has no live regions: a standalone empty state announces a change of its words once (never the words it mounts with); inside a CommandPalette the palette announces each search’s outcome instead. What VoiceOver or TalkBack read is not measured.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Custom content",
      code: `
import {CommandPaletteEmpty, Text, VStack} from '@astryxdesign/react-native';

<CommandPaletteEmpty>
  <VStack gap={1}>
    <Text weight="semibold" justify="center">
      Nothing matches
    </Text>
    <Text
      type="supporting"
      color="secondary"
      justify="center"
    >
      Try a shorter word
    </Text>
  </VStack>
</CommandPaletteEmpty>
`,
    },
  ],
};
