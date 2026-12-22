// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MoreMenu",
  displayName: "More Menu",
  import: "@astryxdesign/react-native",
  category: "Action",
  keywords: [
    "moremenu",
    "overflow",
    "kebab",
    "dotmenu",
    "threedot",
    "ellipsis",
    "dropdown",
    "contextmenu",
    "actionmenu",
  ],
  usage: {
    description: "An overflow menu behind an icon-only \"more\" button.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- icon takes a shared icon name, not free-form content (core accepts any React node).\n- No controlled open prop (core has none): the doc site cannot show it open without a press, so there is no open state.\n- The menu is DropdownMenu’s and shares its gaps (press-drag-release in the drawn menu, keyboard navigation, light dismiss needs a LayerProvider) and its iOS system menu rules (rows that are data only).\n\nNative additions: iOS system menu.",
    bestPractices: [],
  },
  props: [
    {
      name: "items",
      type: "ReadonlyArray<DropdownMenuOption>",
      description: "items.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the trigger button and tooltip text.",
      default: "'More options'",
    },
    {
      name: "variant",
      type: "'primary' | 'secondary' | 'ghost' | 'destructive'",
      description: "variant.",
      default: "'ghost'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Takes an icon name.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "placement.",
      default: "'below'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "alignment.",
      default: "'start'",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive' | 'auto' | 'native'",
      description: "presentation.",
      default: "'auto'",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
    },
    {
      name: "title",
      type: "string",
      description: "The menu's title: a short line above its rows saying what the menu is about (who made the item and when, a byline). On iOS it is the system menu's title (UIMenu `title`: small secondary words above the rows); on Android and in the drawn menu, a header line in the supporting type above the rows. Read as a heading. With a plain-text `header` too, the title is the menu's title and the header a line under it (the menu then draws, since the system menu has one title); a `header` alone that is plain text is the system menu's title.",
    },
    {
      name: "surface",
      type: "'default' | 'glass'",
      description: "What the trigger sits on, as IconButton `surface`: 'default' (the variant's fill) or 'glass' (a 44 pt circle on the platform's glass material, for a menu button floating over content).",
    },
  ],
  examples: [
    {
      label: "Overflow actions",
      code: `
import {DropdownMenuItem, MoreMenu} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<>
  <MoreMenu
    items={[
      {label: "Edit"},
      {label: "Duplicate"},
      {label: "Delete"},
    ]}
  />
  <MenuPreview
    isStatic
    title="More options"
  >
    <DropdownMenuItem label="Edit" />
    <DropdownMenuItem label="Duplicate" />
    <DropdownMenuItem label="Delete" />
  </MenuPreview>
</>
`,
    },
    {
      label: "Aligned to the trailing edge of a card header",
      code: `
import {DropdownMenuDivider, DropdownMenuItem, MoreMenu, Text} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<>
  <Text>Quarterly report</Text>
  <MoreMenu
    items={[
      {label: "Download", icon: "arrowDown"},
      {label: "Share", icon: "externalLink"},
      {type: "divider"},
      {label: "Delete", variant: "destructive"},
    ]}
    label="Report actions"
    alignment="end"
  />
  <MenuPreview
    isStatic
    title="Report actions"
  >
    <DropdownMenuItem label="Download" icon="arrowDown" />
    <DropdownMenuItem label="Share" icon="externalLink" />
    <DropdownMenuDivider />
    <DropdownMenuItem label="Delete" variant="destructive" />
  </MenuPreview>
</>
`,
    },
    {
      label: "As a bottom sheet",
      code: `
import {MoreMenu} from '@astryxdesign/react-native';

<MoreMenu
  items={[
    {label: "Reply"},
    {label: "Forward"},
    {label: "Mark unread"},
  ]}
  label="Message actions"
  presentation="bottom-sheet"
/>
`,
    },
  ],
};
