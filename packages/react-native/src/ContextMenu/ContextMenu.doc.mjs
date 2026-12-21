// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A menu opened on a trigger area by a long press.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Opens on a long press (500 ms) instead of a right-click; a pointer’s secondary button is not read.\n- Hardware keyboard, Android: in a window that holds a stack screen, the Menu key or Shift+F10 on the focused element that carries the Show menu action (the single child when it passes accessibility props to its native view: a React Native Pressable, View or Text, the library’s Pressable, or an app component that does; an interactive Item or ListItem, a ClickableCard or a SelectableCard inside it; or an element using useContextMenuAccessibilityActions; a library Button, IconButton, Link, Text, CheckboxListItem, RadioListItem, TableRow or SideNavItem carries none) opens the menu against the area, as the web’s keyboard-opened menu does; the popover menu’s first row takes the keyboard focus (not checked for the bottom-sheet presentation), Back closes it, and so does Escape in the generated shell’s activity or a Modal’s window, and the trigger, if it is still on screen, takes the focus back. A trigger in a window without a stack screen (a Dialog, or a Drawer or BottomSheet with its scrim) gets no key, nor does a ContextMenu whose several children carry no element with the action. iOS (an iPad’s hardware keyboard): not built; no key opens the menu.\n- Drawn menu: the hold that opens the menu cancels the press of a library control inside the area (its highlight goes; the release does nothing); its single child’s own onPress/onClick (an app’s cell, a React Native Pressable) skips that release too; a pressable deeper inside an app’s cell guards its handler with useContextMenuPressScope. The drawn menu has no lifted preview or dimmed backdrop; the iOS system context menu (SystemMenuProvider with the platform package) has both and cancels every touch inside the area, as UIKit does.\n- iOS system context menu: UIContextMenuInteraction lifts the area itself as the preview and dims the backdrop (no custom preview content); unavailable rows are hidden (HIG › Context menus); rows with React content keep the drawn menu; opened from the screen-reader button it appears anchored at the area without the lifted preview (UIKit opens a context interaction only from a touch); Android draws the Material 3 look. Whether a Pressable inside the area still fires after the hold is not measured.\n- Press-drag-release is not built: lift the finger, then tap a row.\n- Without a LayerProvider the menu opens below the area, not at the touch point (and without light dismiss).\n- menuWidth is web-only (a number or CSS-length union): the menu is at least 160 dp wide (core default) and grows with its rows. triggerAs is web-only: the area is always a block.\n- No controlled open prop (core has none): the doc site cannot show it open without a gesture, so there is no open state.\n- Reaction row (ContextMenuGroup `layout=\"row\"`, ContextMenuItem `glyph`): the system menu draws UIKit’s small elements (iOS 16+; earlier systems list the rows), the drawn menu a row of icon cells; there is no lifted reaction bar above the preview (UIKit has none) and no selected state in the row.\n\nNative additions: iOS system menu, preview.\n\nExported under a second name here, each the same component as the one in brackets (`astryx component <that name>` documents it): ContextMenuCheckboxItem (DropdownMenuCheckboxItem), ContextMenuDivider (DropdownMenuDivider), ContextMenuGroup (DropdownMenuGroup), ContextMenuItem (DropdownMenuItem), ContextMenuRadioGroup (DropdownMenuRadioGroup), ContextMenuRadioItem (DropdownMenuRadioItem), ContextMenuSubMenu (DropdownMenuSubMenu).",
    bestPractices: [
      {
        guidance: true,
        description: "Use `presentation=\"adaptive\"` when the menu should open at the touch point on a wide screen and as a reachable BottomSheet on a compact one.",
      },
      {
        guidance: false,
        description: "Use a ContextMenu as the only way to access important actions; not all users know to long-press.",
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
      description: "items.",
    },
    {
      name: "menuContent",
      type: "React.ReactNode",
      description: "menuContent.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      default: "'Context menu'",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive' | 'auto' | 'native'",
      description: "`popover` opens at the touch point, `bottom-sheet` always uses an action sheet, and `adaptive` uses the BottomSheet on a compact screen: one narrower than the theme `md` breakpoint (768 dp by default) or shorter than 500 dp.",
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
