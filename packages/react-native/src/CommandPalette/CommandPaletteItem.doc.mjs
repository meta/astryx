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
    description: "Use CommandPaletteItem for one non-interactive result row inside CommandPaletteList or CommandPaletteGroup. CommandPalette owns which result is highlighted and chosen; standalone items expose only their explicit visual state and press activation.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- React Native has no option role: the row is a button with the selected state (picker mode); isHighlighted is a fill only and is not announced (no aria-activedescendant).\n- Standalone items expose only their explicit visual state and pointer activation (core); the palette’s keyboard model needs a CommandPalette.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep each value unique within the result list so highlight, active-descendant identity, and selection resolve to the same item.",
      },
      {
        guidance: true,
        description: "Inside CommandPalette, each item is one result row; the query field keeps focus while the highlight moves. On the web, core follows the WAI-ARIA combobox pattern with arrow-key highlighting.",
      },
      {
        guidance: false,
        description: "Nest buttons, links, or other interactive controls inside an item. Option semantics make descendants presentational, so use non-interactive content such as icons, descriptions, and shortcut hints, and activate the option itself.",
      },
      {
        guidance: false,
        description: "Treat isHighlighted as selection. Highlight is the active keyboard result; isSelected represents the chosen value.",
      },
    ],
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "Unique value used for item identity, highlight lookup, and selection.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Non-interactive item content such as a label, icon, description, or keyboard shortcut.",
      required: true,
    },
    {
      name: "onSelect",
      type: "(value: string) => void",
      description: "Called after this item is activated by pointer. Keyboard selection in CommandPalette reports through CommandPalette onValueChange.",
    },
    {
      name: "isHighlighted",
      type: "boolean",
      description: "Whether this item is the active keyboard result. Derived from context when omitted inside CommandPalette.",
      default: "false",
    },
    {
      name: "isSelected",
      type: "boolean",
      description: "Whether this item represents the selected value in picker mode. Derived from the CommandPalette value when omitted inside CommandPalette.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the item is unavailable and suppresses pointer activation.",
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
