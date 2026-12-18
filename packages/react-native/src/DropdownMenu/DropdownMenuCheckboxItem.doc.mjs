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
    description: "An independently checkable option inside DropdownMenu. The row is the checkable item and carries its checked state; the shared Indicator draws the decorative checkbox.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Primary label text identifying the item.",
    },
    {
      name: "description",
      type: "string",
      description: "Secondary description text displayed below the label.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon to display before the label. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "value",
      type: "boolean",
      description: "Whether the item is checked. Controlled; pair with onChange.",
    },
    {
      name: "onChange",
      type: "(checked: boolean) => void",
      description: "Callback fired with the next checked state when the item is toggled.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the item is disabled. A disabled item stays in the accessibility tree as disabled, and the arrow keys and typeahead reach it so keyboard users find it. The pointer highlight skips it, and activation is blocked.",
      default: "false",
    },
    {
      name: "hasCloseOnSelect",
      type: "boolean",
      description: "Whether toggling the item closes the menu. Checkbox items default to staying open so several can be toggled in a single session.",
      default: "false",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content to render after the label and description, such as a keyboard shortcut hint or badge.",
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
