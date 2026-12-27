// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "RadioIndicator",
  displayName: "Radio Indicator",
  import: "@astryxdesign/react-native",
  group: "Indicator",
  category: "Form Controls",
  usage: {
    description: "The radio picture: a circle with an inner dot when chosen.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Replacement by name (core defineTheme({indicators: {radio: …}}), or mapping the check indicator to a radio) is not available: the library's ThemeDefinition has no indicators entry.\n- Theme component overrides for the 'radio-indicator' targets are not applied; the look follows theme tokens only.",
  },
  props: [
    {
      name: "state",
      type: "'unchecked' | 'checked'",
      description: "state.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Radio indicator",
      code: `
import {RadioIndicator} from '@astryxdesign/react-native';

<RadioIndicator state="checked" />
`,
    },
    {
      label: "Use radio visuals for single selection",
      code: `
import {HStack, RadioIndicator, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <HStack gap={2} vAlign="center">
    <RadioIndicator size="sm" state="checked" />
    <Text>Standard shipping</Text>
  </HStack>
  <HStack gap={2} vAlign="center">
    <RadioIndicator size="sm" state="unchecked" />
    <Text>Express shipping</Text>
  </HStack>
  <HStack gap={2} vAlign="center">
    <RadioIndicator size="sm" state="unchecked" />
    <Text>Pick up in store</Text>
  </HStack>
</VStack>
`,
    },
  ],
};
