// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuItem",
  displayName: "Dropdown Menu Item",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "Use DropdownMenuItem inside DropdownMenu compound mode for one action or destination. Keep label, description, icon, and endContent non-interactive; controls belong in separate rows or the menu header/footer.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use href for a destination so LinkProvider and the app’s link opener handle it.",
      },
      {
        guidance: true,
        description: "Use hasCloseOnSelect=false only when activation reports a result in place on the same row.",
      },
      {
        guidance: false,
        description: "Put buttons, links, or other focusable controls inside label, description, or endContent. Each menu row is one interactive target.",
      },
    ],
  },
  props: [
    {
      name: "icon",
      type: "IconName",
      description: "Icon to display before the label. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "label",
      type: "string",
      description: "Primary label text.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Secondary description text displayed below the label.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Callback when the item is selected. On a row with `href` it runs before the destination opens.",
    },
    {
      name: "href",
      type: "string",
      description: "Address the row navigates to. The row opens it through LinkProvider and the app’s link opener after onClick.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the row is unavailable. Disabled rows say they are disabled, drop their link destination and ignore presses.",
      default: "false",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Non-interactive content rendered after the label and description.",
    },
    {
      name: "hasCloseOnSelect",
      type: "boolean",
      description: "Whether activating the item closes the menu. Set false for an action that reports its result on the item itself.",
      default: "true",
    },
    {
      name: "variant",
      type: "'default' | 'destructive'",
      description: "Visual variant. 'destructive' renders the label, description, and icon in the error color for dangerous actions (e.g. Delete).",
      default: "'default'",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "glyph",
      type: "string",
      description: "An emoji or one or two characters drawn where the icon goes, in its own colours (a reaction such as 👍). A system menu renders it as the row’s image; `icon` wins when both are set.",
    },
  ],
  examples: [
    {
      label: "Action row",
      code: `
import {DropdownMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Actions"
>
  <DropdownMenuItem
    label="Edit"
    description="Modify this item"
  />
  <DropdownMenuItem label="Duplicate" icon="copy" />
</MenuPreview>
`,
    },
    {
      label: "Icon, description and a shortcut hint",
      code: `
import {DropdownMenuItem, Kbd} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Edit"
>
  <DropdownMenuItem
    label="Copy"
    icon="copy"
    description="Copies the selection"
    endContent={<Kbd keys="mod+c" />}
  />
</MenuPreview>
`,
    },
    {
      label: "Destination row",
      code: `
import {DropdownMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Help"
>
  <DropdownMenuItem
    label="Open documentation"
    icon="externalLink"
    href="https://example.com/docs"
  />
</MenuPreview>
`,
    },
  ],
};
