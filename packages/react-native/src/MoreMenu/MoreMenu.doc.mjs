// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "MoreMenu is a three-dot button that opens a list of actions. Use it for secondary actions that don't need to be always visible, like in table rows, card headers, or toolbars. Its accessible name and `id` stay component-owned.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- icon takes a shared icon name, not free-form content (core accepts any React node).\n- No controlled open prop (core has none): the doc site cannot show it open without a press, so there is no open state.\n- The menu is DropdownMenu’s and shares its gaps (press-drag-release in the drawn menu, keyboard navigation, light dismiss needs a LayerProvider) and its iOS system menu rules (rows that are data only).\n\nNative additions: iOS system menu.",
    bestPractices: [
      {
        guidance: true,
        description: "Use for overflow or secondary actions; keep primary actions visible outside the menu.",
      },
      {
        guidance: true,
        description: "Use dividers or sections to group related actions when the menu has many items.",
      },
      {
        guidance: true,
        description: "Use `presentation=\"adaptive\"` when the visible overflow trigger should open a thumb-reachable BottomSheet on compact touch devices.",
      },
      {
        guidance: false,
        description: "Hide primary actions inside a MoreMenu; they should be directly visible.",
      },
    ],
  },
  props: [
    {
      name: "items",
      type: "ReadonlyArray<DropdownMenuOption>",
      description: "Menu items: data array of actions, dividers, and sections. Same type as DropdownMenu items prop.",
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
      description: "Visual style variant of the trigger button.",
      default: "'ghost'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size of the trigger button. Without it, the trigger takes the surrounding size (from a SizeProvider, ButtonGroup, or Toolbar), else md.",
      default: "'md'",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Override the default three-dot icon. Accepts any ReactNode.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the menu trigger is disabled.",
      default: "false",
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "Position of the menu relative to the trigger. Logical: start/end resolve against the menu's own inherited direction (RTL mirrors).",
      default: "'below'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "Alignment along the placement axis. Use 'end' to align the menu with the trigger's trailing edge, which is usually what an overflow menu wants.",
      default: "'start'",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive' | 'auto' | 'native'",
      description: "Presentation policy forwarded to DropdownMenu. `adaptive` keeps the anchored popover on pointer-based layouts and uses a BottomSheet on a compact touch screen: a coarse primary pointer, and a viewport narrower than the theme `md` breakpoint (768 dp by default) or shorter than 500 dp. Omitted, the menu is the anchored popover, and under a finger or a pen, on every device, its trigger opens as it is pressed (inside a scroll view, after the 150 ms content-touch delay), and the opening finger picks after moving 10 px. Pass 'popover' to keep the pointer behavior on every device, a 500 ms hold included.",
      default: "'auto'",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback fired when the menu opens or closes.",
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
