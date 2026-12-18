// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenu",
  displayName: "Dropdown Menu",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  keywords: [
    "dropdown",
    "menu",
    "popover",
    "select",
    "actions",
    "contextmenu",
    "overflow",
    "kebab",
    "menubutton",
  ],
  usage: {
    description: "A dropdown menu that displays a list of actionable items in a popup triggered by a button. Use to present action options as a next step in a process, or to offer contextual actions without cluttering the interface. Core lets a held finger or mouse drag straight into the menu and act on release; here a tap opens the menu and a second tap picks a row.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- renderTrigger returns React Native content and receives the trigger props to spread onto the control: onClick, aria-haspopup and aria-expanded (as on the web), plus isDisabled. Without it the trigger is the built-in button; MoreMenu is the icon-only form.\n- menuWidth is web-only (a number or CSS-length union): the anchored menu is at least as wide as its trigger and grows with its rows up to the safe area.\n- Press-drag-release is not built in the drawn menu: a tap opens it and a second tap picks a row (core also lets a held finger or mouse drag into the menu and act on release; the iOS system menu does this itself).\n- iOS system menu (an app that provides SystemMenuProvider with the platform package’s nativeSystemMenu): only a menu whose rows are data goes native. endContent, a React header or footer, a submenu inside a submenu, a DropdownMenuSubMenu with onOpenChange (UIKit reports no submenu opening) or a row that is not a menu part (a wrapper or custom component) keep the drawn menu, since React content cannot go inside UIMenu. A plain-text header becomes the menu title.\n- In the iOS system menu, submenu presentation (flyout or drill-in), placement, alignment, menuMaxHeight and the row order (UIKit puts the rows nearest the finger first) are UIKit’s; a radio group’s label is not drawn; the trigger’s press feedback is a content dim, not the Button press look. Android has no system menu yet: it draws the Material 3 look. Native behaviour is simulator evidence only.\n- Drawn look: on iOS UIMenu’s as of iOS 26 (17/15/13 pt type, 42 pt rows, leading checkmarks and icons; geometry measured from the system menu on an iOS 27.1 simulator), on Android Material 3’s, on the web core’s. React Native core has no blur view, so the iOS panel is the opaque popover fill, not the system glass; the growth from the trigger is a scale and fade, not UIKit’s morph out of the button.\n- No hardware-keyboard navigation (arrow keys, typeahead, Home/End) inside the menu.\n- With a header or footer the anchored menu is not a modal dialog that keeps focus inside: a screen reader can move past its edges (not measured).\n- Light dismiss needs a LayerProvider (there a tap outside closes the menu and goes nowhere else); without one the menu is drawn in place (no flip or clamp, clipped by an ancestor that hides overflow) and closes through its trigger, a row, Android back or the escape gesture.\n- In the bottom sheet, Android back and the escape gesture close the whole menu instead of leaving a drilled-in view first (the Back row does that).\n- The contract requires items (the core doc marks it required): compound mode passes items={[]} with children.\n- Initial focus on the first row and focus return to the trigger send the screen-reader focus event; where VoiceOver or TalkBack land is not measured.\n\nNative additions: iOS system menu.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep menu items concise and action-oriented so users can scan options quickly.",
      },
      {
        guidance: true,
        description: "Use sections and dividers to group related actions when the menu has many items.",
      },
      {
        guidance: true,
        description: "For a short, flat action set, use presentation=\"bottom-sheet\" when product policy calls for a modal touch surface.",
      },
      {
        guidance: true,
        description: "Use presentation=\"adaptive\" when the same short action set should remain anchored on a wide screen and become a BottomSheet on a compact one.",
      },
      {
        guidance: true,
        description: "For a hierarchy that cannot fit as adjacent flyouts on a compact touch surface, a product may explicitly use a drill-in interaction with a Back action.",
      },
      {
        guidance: true,
        description: "Choose presentation explicitly in product code. A compact window size is one useful policy, but DropdownMenu does not impose a universal device breakpoint.",
      },
      {
        guidance: true,
        description: "When the content is no longer a short list of immediate actions, reevaluate the interaction and choose a component that matches the actual task; content traits alone do not determine the component.",
      },
      {
        guidance: false,
        description: "Use a DropdownMenu for navigation; use a navigation component instead.",
      },
      {
        guidance: false,
        description: "Place more than 10–12 items in a single menu without grouping them into sections.",
      },
    ],
  },
  props: [
    {
      name: "button",
      type: "DropdownMenuButtonProps",
      description: "Props for the trigger button (Button props except onClick). Mutually exclusive with `renderTrigger`.",
    },
    {
      name: "renderTrigger",
      type: "DropdownMenuTriggerRenderer",
      description: "Draws the control the menu hangs off (an IconButton, a chip, an avatar, a list row) instead of the built-in Button. It receives the web's {onClick, aria-haspopup, aria-expanded} plus isDisabled, so the web's spread works unchanged: `renderTrigger={props => <IconButton icon=\"moreHorizontal\" label=\"More\" {...props} />}`. IconButton and Button say the menu's state (expanded or collapsed) and, for aria-haspopup 'menu', the hint \"Menu\"; aria-haspopup is 'dialog', with no hint, for a menu that opens as a dialog: a bottom sheet, or a drawn menu whose header or footer renders something. isDisabled is DropdownMenu's own (a library prop): through the spread the control draws disabled, and onClick does nothing meanwhile. Inside an AppHeader, the header decides how the trigger is drawn and what it says. aria-controls is web-only. The control's own label names the trigger. Mutually exclusive with `button`.",
    },
    {
      name: "items",
      type: "ReadonlyArray<DropdownMenuOption>",
      description: "Array of menu entries. Each entry is one of: an action item `{label, onClick?, href?, icon?, description?, endContent?, isDisabled?, variant?, hasCloseOnSelect?, id?}` (`href` makes the row open that destination; variant `\"destructive\"` renders it in the error color; `endContent` holds trailing content such as a keyboard-shortcut hint; `id` is the row's stable React key, needed only when the array reorders or filters), a divider `{type: \"divider\"}`, or a section `{type: \"section\", title?, id?, items: [...action items]}`.",
      required: true,
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive' | 'auto' | 'native'",
      description: "Presentation surface for data-driven items. 'popover' stays anchored, 'bottom-sheet' always renders the actions in a modal BottomSheet, and 'adaptive' uses a BottomSheet on a compact screen while remaining anchored elsewhere. Compound children currently support popover only.",
      default: "'auto'",
    },
    {
      name: "isMenuOpen",
      type: "boolean",
      description: "Controlled open state for the menu. Mounting with true renders the menu open without moving focus into it; focus moves to the first item only when the menu opens after mount.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback fired when the open state changes.",
    },
    {
      name: "menuMaxHeight",
      type: "number",
      description: "Maximum height in dp for the popover presentation, for a menu that must fit its rows. Lifts the default 300 dp cap; the viewport still bounds it.",
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "Content above the rows and outside the menu itself — a filter field, a toggle. A menu holds only its rows, so a control that is not a row goes here or in `footer`, never among the rows. It keeps its own keys and presses. With a header or footer the popover is a modal dialog around the header, the menu and the footer; Android back and the VoiceOver escape gesture close it. The bottom sheet shows it above the actions.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "Content below the rows and outside the menu itself — a \"Create\" button. Tab from the menu moves into it, and Tab past its last control wraps to the start of the dialog (see `header`). The bottom sheet shows it below the actions.",
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "Popover placement relative to the trigger. Ignored by the bottom-sheet presentation. Logical: start/end resolve against the menu's own inherited direction (RTL mirrors).",
      default: "'below'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "Popover alignment along the placement axis. Ignored by the bottom-sheet presentation. Logical: start/end follow the menu's own inherited direction (RTL mirrors).",
      default: "'start'",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Callback fired when the trigger is pressed.",
    },
    {
      name: "hasChevron",
      type: "boolean",
      description: "Whether to show a chevron icon on the trigger button. Set to false for icon-only triggers.",
      default: "true",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Compound-mode menu content: DropdownMenuItem, DropdownMenuDivider, DropdownMenuSubMenu (a flyout on a laptop, a drilled-in view with a Back row on a phone), and the selectable items. Mutually exclusive with `items`.",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "title",
      type: "string",
      description: "The menu's title: a short line above its rows saying what the menu is about (who made the item and when, a byline). On iOS it is the system menu's title (UIMenu `title`: small secondary words above the rows); on Android and in the drawn menu, a header line in the supporting type above the rows. Read as a heading. With a plain-text `header` too, the title is the menu's title and the header a line under it (the menu then draws, since the system menu has one title); a `header` alone that is plain text is the system menu's title.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the trigger: the built-in Button (as `button.isDisabled`) or a renderTrigger control (its onClick does nothing and it receives isDisabled).",
    },
    {
      name: "triggerLook",
      type: "'button' | 'title' | 'large-title'",
      description: "How the trigger is drawn: `button` (core’s Button look), `title` (the navigation bar’s title type with a small chevron, no fill: a title that opens a menu of places or modes) or `large-title` (a large title at the top of a page). `button.label` is the title’s words. A title look is the screen’s heading for screen readers (the header role, so the headings rotor finds it) and keeps the expanded state and the activate action; React Native gives an element one role, so it is not also announced as a button.",
    },
  ],
  examples: [
    {
      label: "Data-driven actions",
      code: `
import {DropdownMenu} from '@astryxdesign/react-native';

<DropdownMenu
  items={[
    {label: "Edit project", icon: "wrench"},
    {label: "Duplicate project", icon: "copy"},
    {label: "Share project", icon: "externalLink"},
    {label: "Archive project", icon: "archive"},
  ]}
  button={{label: "Actions"}}
  isMenuOpen={false}
  onOpenChange={setIsMenuOpen}
/>
`,
    },
    {
      label: "Sections, dividers, a sub-menu, a link and a destructive row",
      code: `
import {DropdownMenu} from '@astryxdesign/react-native';

<DropdownMenu
  items={PROJECT_ITEMS}
  button={{label: "Project", icon: "menu", variant: "ghost"}}
  isMenuOpen={false}
  onOpenChange={setIsMenuOpen}
/>
`,
    },
    {
      label: "Compound rows: checkboxes, a radio group and a sub-menu",
      code: `
import {DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuDivider, DropdownMenuGroup, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSubMenu} from '@astryxdesign/react-native';

<DropdownMenu
  items={[]}
  button={{label: "View"}}
  isMenuOpen={false}
  onOpenChange={setIsMenuOpen}
>
  <DropdownMenuGroup title="Show">
    <DropdownMenuCheckboxItem
      label="Grid lines"
      value
      onChange={setValue}
    />
    <DropdownMenuCheckboxItem
      label="Hidden files"
      value={false}
      onChange={setValue}
    />
  </DropdownMenuGroup>
  <DropdownMenuDivider />
  <DropdownMenuRadioGroup
    label="Sort by"
    value="newest"
    onChange={setValue}
  >
    <DropdownMenuRadioItem value="newest" label="Newest" />
    <DropdownMenuRadioItem value="oldest" label="Oldest" />
    <DropdownMenuRadioItem value="name" label="Name" />
  </DropdownMenuRadioGroup>
  <DropdownMenuDivider />
  <DropdownMenuSubMenu label="Export as" icon="upload">
    <DropdownMenuItem label="PDF" />
    <DropdownMenuItem label="CSV" />
  </DropdownMenuSubMenu>
</DropdownMenu>
`,
    },
    {
      label: "Header and footer outside the rows",
      code: `
import {Button, DropdownMenu, Text} from '@astryxdesign/react-native';

<DropdownMenu
  items={[{label: "Bug"}, {label: "Feature"}, {label: "Question"}]}
  button={{label: "Labels"}}
  header={
    <Text type="supporting" color="secondary">
      Showing 3 of 12 labels
    </Text>
  }
  footer={<Button label="Manage labels" variant="ghost" width="fill" />}
  isMenuOpen={false}
  onOpenChange={setIsMenuOpen}
/>
`,
    },
    {
      label: "Presented as a bottom sheet",
      code: `
import {DropdownMenu} from '@astryxdesign/react-native';

<DropdownMenu
  items={[
    {label: "Copy link", icon: "copy"},
    {label: "Email", icon: "externalLink"},
    {
      label: "More",
      items: [{label: "Print"}, {label: "Embed"}],
    },
  ]}
  button={{label: "Share"}}
  presentation="bottom-sheet"
  isMenuOpen={false}
  onOpenChange={setIsMenuOpen}
/>
`,
    },
    {
      label: "A title that opens a menu",
      code: `
import {DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem} from '@astryxdesign/react-native';

<DropdownMenu
  triggerLook="title"
  items={[]}
  button={{label: "Library"}}
>
  <DropdownMenuRadioGroup
    label="Places"
    value="all"
    onChange={setValue}
  >
    <DropdownMenuRadioItem value="all" label="Library" icon="folder" />
    <DropdownMenuRadioItem value="mine" label="Created by me" icon="person" />
    <DropdownMenuRadioItem value="shared" label="Shared with me" icon="users" />
    <DropdownMenuRadioItem value="favorites" label="Favorites" icon="heart" />
  </DropdownMenuRadioGroup>
</DropdownMenu>
`,
    },
  ],
};
