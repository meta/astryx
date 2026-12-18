// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ContextMenu",
  displayName: "Context Menu",
  import: "@astryxdesign/react-native",
  group: "ContextMenu",
  category: "Action",
  keywords: [
    "contextmenu",
    "right-click",
    "menu",
    "popover",
    "actions",
    "context",
  ],
  usage: {
    description: "A context menu that appears at the touch point on a long press. Use to provide contextual actions for specific elements or regions without cluttering the UI with visible buttons.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Opens on a long press (500 ms) instead of a right-click; a pointer’s secondary button is not read.\n- Drawn menu: the hold that opens the menu cancels the press of a library control inside the area (its highlight goes; the release does nothing); its single child’s own onPress/onClick (an app’s cell, a React Native Pressable) skips that release too; a pressable deeper inside an app’s cell guards its handler with useContextMenuPressScope. The drawn menu has no lifted preview or dimmed backdrop (audit row 3); the iOS system context menu (SystemMenuProvider with the platform package) has both and cancels every touch inside the area, as UIKit does.\n- iOS system context menu: UIContextMenuInteraction lifts the area itself as the preview and dims the backdrop (no custom preview content); unavailable rows are hidden (HIG › Context menus); rows with React content keep the drawn menu; opened from the screen-reader button it appears anchored at the area without the lifted preview (UIKit opens a context interaction only from a touch); Android draws the Material 3 look. Whether a Pressable inside the area still fires after the hold is not measured.\n- Press-drag-release is not built: lift the finger, then tap a row.\n- Without a LayerProvider the menu opens below the area, not at the touch point (and without light dismiss).\n- menuWidth is web-only (a number or CSS-length union): the menu is at least 160 dp wide (core default) and grows with its rows. triggerAs is web-only: the area is always a block.\n- No controlled open prop (core has none): the doc site cannot show it open without a gesture, so there is no open state.\n- Reaction row (ContextMenuGroup `layout=\"row\"`, ContextMenuItem `glyph`): the system menu draws UIKit’s small elements (iOS 16+; earlier systems list the rows), the drawn menu a row of icon cells; there is no lifted reaction bar above the preview (UIKit has none) and no selected state in the row.\n\nNative additions: iOS system menu, preview.\n\nExported under a second name here, each the same component as the one in brackets (`astryx component <that name>` documents it): ContextMenuCheckboxItem (DropdownMenuCheckboxItem), ContextMenuDivider (DropdownMenuDivider), ContextMenuGroup (DropdownMenuGroup), ContextMenuItem (DropdownMenuItem), ContextMenuRadioGroup (DropdownMenuRadioGroup), ContextMenuRadioItem (DropdownMenuRadioItem), ContextMenuSubMenu (DropdownMenuSubMenu).",
    bestPractices: [
      {
        guidance: true,
        description: "Keep menu items concise and action-oriented; users expect quick access to contextual actions.",
      },
      {
        guidance: true,
        description: "Use sections and dividers to group related actions when the menu has many items.",
      },
      {
        guidance: true,
        description: "Use `presentation=\"adaptive\"` when the menu should open at the touch point on a wide screen and as a reachable BottomSheet on a compact one.",
      },
      {
        guidance: true,
        description: "Ensure all context menu actions are also accessible via other UI elements for keyboard-only users.",
      },
      {
        guidance: true,
        description: "Keep a visible MoreMenu or equivalent trigger for important mobile actions; long-press must not be the only route.",
      },
      {
        guidance: false,
        description: "Use a ContextMenu as the only way to access important actions; not all users know to long-press.",
      },
      {
        guidance: false,
        description: "Place more than 10–12 items in a single menu without grouping them into sections.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "The trigger area: long-press this content to open the menu.",
      required: true,
    },
    {
      name: "items",
      type: "ReadonlyArray<ContextMenuOption>",
      description: "Data-driven menu entries. Pass exactly one of `items` or `menuContent`. Each entry is one of: an action item `{label, onClick?, icon?, isDisabled?, variant?, items?}` (nested `items` open a flyout in popover presentation and drill into a new view in bottom-sheet presentation; variant `\"destructive\"` renders it in the error color), a divider `{type: \"divider\"}`, or a section `{type: \"section\", title?, items: [...action items]}`.",
    },
    {
      name: "menuContent",
      type: "React.ReactNode",
      description: "Custom JSX menu content for compound mode. Pass exactly one of `menuContent` or `items`.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size of menu items: controls padding density.",
      default: "'md'",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible name for the menu surface, announced when it opens.",
      default: "'Context menu'",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback fired when the menu opens or closes.",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive' | 'auto' | 'native'",
      description: "Presentation policy. `popover` opens at the touch point, `bottom-sheet` always uses an action sheet, and `adaptive` uses the BottomSheet on a compact screen: one narrower than the theme `md` breakpoint (768 dp by default) or shorter than 500 dp.",
      default: "'auto'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "When true, a long press does not open the menu.",
      default: "false",
    },
    {
      name: "preview",
      type: "React.ReactNode",
      description: "The card the iOS system context menu lifts above its rows while it is open (UIKit's custom preview; the platform package's system menu, revision 2, `systemMenu.preview`), drawn in the theme's light or dark mode. Shown only when the system menu presents and only in the app's own runtime (a namespaced runtime gets none); the drawn menu (Android, a menu the system cannot carry) has no preview. Width at most the window's less 32 pt, height at most 0.6 of it. Without it the system lifts the touched area itself. iOS only.",
    },
  ],
  examples: [
    {
      label: "Long-press an area",
      code: `
import {Card, ContextMenu, Heading, Text, VStack} from '@astryxdesign/react-native';

<ContextMenu
  items={[
    {label: "Edit"},
    {label: "Duplicate"},
    {type: "divider"},
    {label: "Delete"},
  ]}
>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>Project brief</Heading>
      <Text type="supporting" color="secondary">
        Edited today
      </Text>
    </VStack>
  </Card>
</ContextMenu>
`,
    },
    {
      label: "Compound menu content",
      code: `
import {Card, ContextMenu, ContextMenuDivider, ContextMenuItem, Heading, Text, VStack} from '@astryxdesign/react-native';

<ContextMenu
  label="File actions"
  menuContent={
    <>
      <ContextMenuItem label="Open" />
      <ContextMenuItem label="Rename" />
      <ContextMenuDivider />
      <ContextMenuItem label="Delete" variant="destructive" />
    </>
  }
>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>report.pdf</Heading>
      <Text type="supporting" color="secondary">
        2.4 MB · PDF
      </Text>
    </VStack>
  </Card>
</ContextMenu>
`,
    },
    {
      label: "Reaction row",
      code: `
import {Card, ContextMenu, ContextMenuGroup, ContextMenuItem, Heading, Text, VStack} from '@astryxdesign/react-native';

<ContextMenu
  label="Reactions"
  menuContent={
    <>
      <ContextMenuGroup layout="row">
        <ContextMenuItem label="Like" glyph="👍" />
        <ContextMenuItem label="Love" glyph="❤️" />
        <ContextMenuItem label="Laugh" glyph="😆" />
        <ContextMenuItem label="Wow" glyph="😮" />
      </ContextMenuGroup>
      <ContextMenuItem label="Reply" icon="reply" />
      <ContextMenuItem label="Copy" icon="copy" />
    </>
  }
>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>Lunch at noon?</Heading>
      <Text type="supporting" color="secondary">
        Maya · 9:41
      </Text>
    </VStack>
  </Card>
</ContextMenu>
`,
    },
    {
      label: "As an action sheet",
      code: `
import {Card, ContextMenu, Heading, Text, VStack} from '@astryxdesign/react-native';

<ContextMenu
  presentation="bottom-sheet"
  items={[
    {label: "Reply"},
    {label: "Copy"},
    {
      label: "More",
      items: [{label: "Pin"}, {label: "Report"}],
    },
  ]}
>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>On my way!</Heading>
      <Text type="supporting" color="secondary">
        Sam · 9:42
      </Text>
    </VStack>
  </Card>
</ContextMenu>
`,
    },
  ],
};
