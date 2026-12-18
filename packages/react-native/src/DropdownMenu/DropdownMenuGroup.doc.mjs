// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuGroup",
  displayName: "Dropdown Menu Group",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "Use DropdownMenuGroup to give related compound-menu rows one visible and programmatic name. Use an untitled group only when a separate name would not help people understand the rows.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use short, descriptive title content that explains what the grouped rows have in common.",
      },
      {
        guidance: true,
        description: "Keep the title non-interactive so every available action stays a row of the menu.",
      },
      {
        guidance: false,
        description: "Place buttons, links, fields, or other controls in title. Put them in DropdownMenu header or footer instead.",
      },
      {
        guidance: false,
        description: "Wrap rows that do not form a meaningful set; a group adds structure only when its relationship helps users.",
      },
    ],
  },
  props: [
    {
      name: "title",
      type: "string",
      description: "Non-interactive heading content shown above the rows and used as the group's accessible name. Omit for an unnamed group; place controls in DropdownMenu header or footer.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "The grouped rows: DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuRadioGroup, or DropdownMenuSubMenu.",
    },
    {
      name: "layout",
      type: "'list' | 'row'",
      description: "`list` (default): one row per item. `row`: the items side by side as icon-only actions named by their labels — a system menu shows UIKit’s small elements (`preferredElementSize = .small`, iOS 16+), the drawn menu a row of icon cells. Give each item an `icon` or a `glyph`.",
    },
  ],
  examples: [
    {
      label: "Titled group",
      code: `
import {DropdownMenuGroup, DropdownMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="History"
>
  <DropdownMenuGroup title="Version history">
    <DropdownMenuItem label="Restore this version" />
    <DropdownMenuItem label="Compare with current" />
  </DropdownMenuGroup>
</MenuPreview>
`,
    },
  ],
};
