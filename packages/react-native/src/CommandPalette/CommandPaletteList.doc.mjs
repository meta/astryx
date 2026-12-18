// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CommandPaletteList",
  displayName: "Command Palette List",
  import: "@astryxdesign/react-native",
  group: "CommandPalette",
  category: "Overlay",
  usage: {
    description: "Scrollable results container. Renders as a list of options standalone, and inside CommandPalette while selectable results exist. Contains CommandPaletteItem and CommandPaletteGroup children.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- React Native has no listbox role: the container is a list named by label and its rows are buttons.\n- Inside an owner’s vertical ScrollView the rows render in flow and do not window (a nested same-orientation FlatList cannot); CommandPalette’s modal panels bound the list so it windows there.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Items, groups, and empty states.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the listbox.",
      default: "'Commands'",
    },
  ],
  examples: [
    {
      label: "Groups and an empty state",
      code: `
import {CommandPaletteEmpty, CommandPaletteGroup, CommandPaletteItem, CommandPaletteList} from '@astryxdesign/react-native';

<CommandPaletteList
  label="Files"
>
  <CommandPaletteGroup heading="Recent">
    <CommandPaletteItem value="report">
      Quarterly report
    </CommandPaletteItem>
    <CommandPaletteItem value="notes">
      Meeting notes
    </CommandPaletteItem>
  </CommandPaletteGroup>
  <CommandPaletteGroup heading="Shared">
    <CommandPaletteItem value="roadmap">
      Roadmap
    </CommandPaletteItem>
  </CommandPaletteGroup>
  <CommandPaletteEmpty>
    No archived files
  </CommandPaletteEmpty>
</CommandPaletteList>
`,
    },
  ],
};
