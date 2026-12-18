// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuSubMenu",
  displayName: "Dropdown Menu Submenu",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "By default (presentation 'adaptive') the row drills in, because a menu here is opened by touch: its rows replace the menu's rows in the same box, led by a Back row named \"Back to <parent>\" that takes focus and returns to the row. With presentation 'flyout' it opens beside the row at the inline end, flipping to stay on screen; opening focuses its first item, and closing returns focus to the row.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- menuWidth is web-only (a number or CSS-length union): a flyout is at least 160 dp wide and grows with its rows.\n- presentation=\"adaptive\" always drills in: a React Native menu is opened by touch, and a mouse or trackpad pointer is not told apart.\n- presentation=\"flyout\" flies out only from an anchored menu inside a LayerProvider; inside a bottom sheet (as core) or without a LayerProvider it drills in. A flyout is not re-placed when an ancestor scrolls.\n- menuDataTestId is web-only: the sub-menu’s own role=\"menu\" view takes `<id>-menu` from the base id instead.\n- Not offered here: `aria-haspopup` (web only).",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "icon",
      type: "IconName",
      description: "icon.",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "hasSpinner",
      type: "boolean",
      description: "hasSpinner.",
      default: "false",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
    },
    {
      name: "presentation",
      type: "'flyout' | 'drill-in' | 'adaptive'",
      description: "presentation.",
      default: "'adaptive'",
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "With a header or footer the sub-menu's surface (the flyout, or the drilled-in view on a phone) is a modal dialog named by the row, beside the menu rather than inside it: the row says it opens a dialog, Tab and Shift+Tab move through the header, the rows and the footer and wrap, Escape returns to the row, and a pointer leaving the flyout closes it only once focus leaves too.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "footer.",
    },
  ],
  examples: [
    {
      label: "Drill into a sub-menu",
      code: `
import {DropdownMenuItem, DropdownMenuSubMenu} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Actions"
>
  <DropdownMenuItem label="Rename" />
  <DropdownMenuSubMenu label="Move to">
    <DropdownMenuItem label="Design" />
    <DropdownMenuItem label="Engineering" />
    <DropdownMenuItem label="Archive" />
  </DropdownMenuSubMenu>
</MenuPreview>
`,
    },
    {
      label: "Icon and description on the row",
      code: `
import {DropdownMenuItem, DropdownMenuSubMenu} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="File"
>
  <DropdownMenuSubMenu
    label="Export"
    icon="upload"
    description="PDF or CSV"
    presentation="drill-in"
  >
    <DropdownMenuItem label="PDF" />
    <DropdownMenuItem label="CSV" />
  </DropdownMenuSubMenu>
</MenuPreview>
`,
    },
  ],
};
