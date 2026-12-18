// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CheckIndicator",
  displayName: "Check Indicator",
  import: "@astryxdesign/react-native",
  group: "Indicator",
  category: "Form Controls",
  usage: {
    description: "The mark on a chosen option: a checkmark by default, and nothing at all when unchosen, so a list of options shows no empty box beside every row. This is the indicator to replace to change what \"chosen\" looks like: mapping it to RadioIndicator gives every single-selection mark radio visuals, including an empty circle on unchosen rows. Unlike the checkbox and radio visuals it renders no chrome of its own (it IS the glyph), so a host's theme target lands on the same element as astryx-icon.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Replacement by name (core defineTheme({indicators: {check: RadioIndicator}})) is not available: the library's ThemeDefinition has no indicators entry, so owners always draw this check.",
  },
  props: [
    {
      name: "state",
      type: "'unchecked' | 'checked'",
      description: "Which state to draw. The default renders nothing when unchecked; a replacement may draw in both states.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "Control size, matching the other indicators.",
      default: "'md'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the owning row is disabled. Purely visual; the owner keeps the real disabled semantics.",
      default: "false",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Rendered INSTEAD of the mark, in every state: a host showing a pending Spinner passes it through whether or not the row is chosen.",
    },
  ],
  examples: [
    {
      label: "Check indicator",
      code: `
import {CheckIndicator, HStack, Text} from '@astryxdesign/react-native';

<HStack
  gap={2}
  vAlign="center"
>
  <CheckIndicator state="checked" />
  <Text>Chosen option</Text>
</HStack>
`,
    },
    {
      label: "Marking the chosen row",
      code: `
import {CheckIndicator, HStack, StackItem, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <HStack gap={2} vAlign="center">
    <StackItem size="fill">
      <Text>Newest first</Text>
    </StackItem>
    <CheckIndicator state="checked" />
  </HStack>
  <HStack gap={2} vAlign="center">
    <StackItem size="fill">
      <Text>Oldest first</Text>
    </StackItem>
    <CheckIndicator state="unchecked" />
  </HStack>
  <HStack gap={2} vAlign="center">
    <StackItem size="fill">
      <Text>Most active</Text>
    </StackItem>
    <CheckIndicator state="unchecked" />
  </HStack>
</VStack>
`,
    },
  ],
};
