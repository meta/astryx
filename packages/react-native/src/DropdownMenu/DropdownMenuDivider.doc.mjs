// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuDivider",
  displayName: "Dropdown Menu Divider",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "The rule between groups of rows.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Not announced as a separator: React Native has no separator role, so the rule is hidden from screen readers (core: role separator, never an arrow-key stop).",
  },
  props: [],
  examples: [
    {
      label: "Between two groups of rows",
      code: `
import {DropdownMenuDivider, DropdownMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="File"
>
  <DropdownMenuItem label="Rename" />
  <DropdownMenuDivider />
  <DropdownMenuItem label="Delete" variant="destructive" />
</MenuPreview>
`,
    },
  ],
};
