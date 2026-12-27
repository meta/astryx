// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuGroup",
  displayName: "Dropdown Menu Group",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "A titled group of rows in a menu.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep the title non-interactive so every available action stays a row of the menu.",
      },
    ],
  },
  props: [
    {
      name: "title",
      type: "string",
      description: "title.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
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
