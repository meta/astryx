// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CommandPaletteItem",
  displayName: "Command Palette Item",
  import: "@astryxdesign/react-native",
  group: "CommandPalette",
  category: "Overlay",
  usage: {
    description: "CommandPalette owns which result is highlighted and chosen; standalone items expose only their explicit visual state and press activation.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- React Native has no option role: the row is a button with the selected state (picker mode); isHighlighted is a fill only and is not announced (no aria-activedescendant).\n- Standalone items expose only their explicit visual state and pointer activation (core); the palette’s keyboard model needs a CommandPalette.",
    bestPractices: [
      {
        guidance: true,
        description: "Inside CommandPalette, each item is one result row; the query field keeps focus while the highlight moves. On the web, core follows the WAI-ARIA combobox pattern with arrow-key highlighting.",
      },
    ],
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "value.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "onSelect",
      type: "(value: string) => void",
      description: "onSelect.",
    },
    {
      name: "isHighlighted",
      type: "boolean",
      description: "isHighlighted.",
      default: "false",
    },
    {
      name: "isSelected",
      type: "boolean",
      description: "isSelected.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Result row",
      code: `
import {CommandPaletteItem, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <CommandPaletteItem value="go-home">
    Go to Dashboard
  </CommandPaletteItem>
</VStack>
`,
    },
    {
      label: "Label, description and shortcut",
      code: `
import {CommandPaletteItem, Kbd, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <CommandPaletteItem value="new-file">
    <Text>Create File</Text>
    <Text type="supporting" color="secondary">
      A blank document
    </Text>
  </CommandPaletteItem>
  <CommandPaletteItem value="search-files">
    <Text>Search Files</Text>
    <Kbd keys="mod+p" />
  </CommandPaletteItem>
</VStack>
`,
    },
  ],
};
