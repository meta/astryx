// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuCheckboxItem",
  displayName: "Dropdown Menu Checkbox Item",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "The row is the checkable item and carries its checked state; the shared Indicator draws the decorative checkbox.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "icon.",
    },
    {
      name: "value",
      type: "boolean",
      description: "value.",
    },
    {
      name: "onChange",
      type: "(checked: boolean) => void",
      description: "onChange.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "A disabled item stays in the accessibility tree as disabled, and the arrow keys and typeahead reach it so keyboard users find it.",
      default: "false",
    },
    {
      name: "hasCloseOnSelect",
      type: "boolean",
      description: "hasCloseOnSelect.",
      default: "false",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "glyph",
      type: "string",
      description: "An emoji or one or two characters drawn where the icon goes, in its own colours (a reaction such as 👍); in a DropdownMenuGroup `layout=\"row\"` cell it is the cell, shown selected while checked. `icon` wins when both are set.",
    },
  ],
  examples: [
    {
      label: "Toggle an option",
      code: `
import {DropdownMenuCheckboxItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="View"
>
  <DropdownMenuCheckboxItem
    label="Show grid lines"
    value={false}
    onChange={setValue}
  />
</MenuPreview>
`,
    },
    {
      label: "Icon and description",
      code: `
import {DropdownMenuCheckboxItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="View"
>
  <DropdownMenuCheckboxItem
    label="Hidden files"
    icon="eyeSlash"
    description="Includes dot files"
    value
    onChange={setValue}
  />
</MenuPreview>
`,
    },
  ],
};
