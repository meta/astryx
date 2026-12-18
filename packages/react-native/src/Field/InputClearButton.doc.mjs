// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "InputClearButton",
  displayName: "Input Clear Button",
  import: "@astryxdesign/react-native",
  group: "Field",
  usage: {
    description: "The clear (×) action every input with `hasClear` draws (core InputClearButton).\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Contextual accessible name for the button, such as \"Clear Search\". The visible tooltip is always the localized generic \"Clear\".",
      required: true,
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Called on a press: the input clears its value and returns focus to itself. Core requires it; the component's props take `onPress` in its place (`InputClearButtonProps`).",
      required: true,
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals. When both are given, `onPress` runs and `onClick` does not.",
    },
  ],
  examples: [
    {
      label: "Clear action with a contextual name",
      code: `
import {HStack, InputClearButton, Text} from '@astryxdesign/react-native';

<HStack
  gap={2}
  vAlign="center"
>
  <Text color="primary">invoices 2026</Text>
  <InputClearButton label="Clear, Search" onClick={handleClick} />
</HStack>
`,
    },
  ],
};
