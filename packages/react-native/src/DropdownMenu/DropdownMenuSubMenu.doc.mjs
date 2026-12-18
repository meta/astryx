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
    description: "A single menu row that reveals a nested flyout of its own items. The row adopts DropdownMenuItem semantics (label / icon / description / isDisabled); its children become the flyout content. By default (presentation 'adaptive') the row drills in, because a menu here is opened by touch: its rows replace the menu's rows in the same box, led by a Back row named \"Back to <parent>\" that takes focus and returns to the row. With presentation 'flyout' it opens beside the row at the inline end, flipping to stay on screen; opening focuses its first item, and closing returns focus to the row. For data-driven menus, give a menu item a nested `items` array instead of using this component directly.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- menuWidth is web-only (a number or CSS-length union): a flyout is at least 160 dp wide and grows with its rows.\n- presentation=\"adaptive\" always drills in: a React Native menu is opened by touch, and a mouse or trackpad pointer is not told apart.\n- presentation=\"flyout\" flies out only from an anchored menu inside a LayerProvider; inside a bottom sheet (as core) or without a LayerProvider it drills in. A flyout is not re-placed when an ancestor scrolls.\n- menuDataTestId is web-only: the sub-menu’s own role=\"menu\" view takes `<id>-menu` from the base id instead.\n- Not offered here: `aria-haspopup` (web only).",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Primary label text for the trigger row.",
      required: true,
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon to display before the label. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "description",
      type: "string",
      description: "Secondary description text displayed below the label.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "The flyout menu items: the same components used at the top level (DropdownMenuItem, nested DropdownMenuSubMenu, selectable items).",
      required: true,
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "A disabled submenu renders its trigger row but never opens the flyout.",
      default: "false",
    },
    {
      name: "hasSpinner",
      type: "boolean",
      description: "Show a spinner in place of the caret, e.g. while a lazy submenu's children are loading.",
      default: "false",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Called when the flyout opens or closes.",
    },
    {
      name: "presentation",
      type: "'flyout' | 'drill-in' | 'adaptive'",
      description: "How the sub-menu shows its rows. 'flyout' opens them beside the row; 'drill-in' replaces the menu's rows with them and a Back row, in the same box; 'adaptive' drills in when a finger opened the menu (a coarse pointer, decided when the menu opened) and flies out otherwise.",
      default: "'adaptive'",
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "Content above the sub-menu's rows and outside its menu, a field that filters them, say. It keeps its own keys and presses. With a header or footer the sub-menu's surface (the flyout, or the drilled-in view on a phone) is a modal dialog named by the row, beside the menu rather than inside it: the row says it opens a dialog, Tab and Shift+Tab move through the header, the rows and the footer and wrap, Escape returns to the row, and a pointer leaving the flyout closes it only once focus leaves too. A ContextMenu does not show it.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "Content below the sub-menu's rows and outside its menu, a door to where the options are managed, say. Same rules as header.",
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
