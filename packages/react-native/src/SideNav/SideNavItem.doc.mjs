// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SideNavItem",
  displayName: "Side Nav Item",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "One destination in a SideNav, optionally holding nested items.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- collapsible takes only the config object: `{}` stands for core’s `true` (the boolean arm is not portable).\n- as is web-only (LinkProvider’s opener handles href).\n- The selected item reads as selected, not as the current page (React Native has no aria-current).\n- In a collapsed rail an item with no icon shows its label’s first letter; nested items open in a Popover (a bottom sheet on a compact screen), and a mouse hover does not open it.",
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
      name: "selectedIcon",
      type: "IconName",
      description: "selectedIcon.",
    },
    {
      name: "isSelected",
      type: "boolean",
      description: "isSelected.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "href",
      type: "string",
      description: "href.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "actions",
      type: "React.ReactNode",
      description: "Row-level secondary controls (icon buttons, menus) rendered as siblings of the primary element at the trailing edge of the row: after the expand/collapse toggle, before any nested children in focus order.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "collapsible",
      type: "{defaultIsCollapsed?: boolean; isCollapsed?: boolean; onCollapsedChange?: (arg0: boolean) => void}",
      description: "Pass an object: defaultIsCollapsed for uncontrolled, isCollapsed + onCollapsedChange for controlled.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
  ],
  examples: [
    {
      label: "A selected destination",
      code: `
import {SideNav, SideNavItem} from '@astryxdesign/react-native';

<SideNav>
  <SideNavItem
    label="Dashboard"
    icon="viewColumns"
    isSelected
  />
  <SideNavItem label="Projects" icon="funnel" />
</SideNav>
`,
    },
    {
      label: "A collapsible group",
      code: `
import {SideNav, SideNavItem} from '@astryxdesign/react-native';

<SideNav>
  <SideNavItem
    label="Projects"
    icon="funnel"
    collapsible={{}}
  >
    <SideNavItem label="Astryx" isSelected onClick={handleClick} />
    <SideNavItem label="Catalog" onClick={handleClick} />
  </SideNavItem>
</SideNav>
`,
    },
    {
      label: "A link with nested items",
      code: `
import {SideNav, SideNavItem} from '@astryxdesign/react-native';

<SideNav>
  <SideNavItem
    label="Settings"
    icon="wrench"
    href="https://example.com/settings"
    collapsible={{}}
  >
    <SideNavItem
      label="Members"
      href="https://example.com/settings/members"
    />
    <SideNavItem
      label="Billing"
      href="https://example.com/settings/billing"
    />
  </SideNavItem>
</SideNav>
`,
    },
    {
      label: "End content and actions",
      code: `
import {Badge, IconButton, SideNav, SideNavItem} from '@astryxdesign/react-native';

<SideNav>
  <SideNavItem
    label="Inbox"
    icon="checkDouble"
    endContent={<Badge label="3" />}
    actions={
      <IconButton
        label="Inbox options"
        icon="moreHorizontal"
        variant="ghost"
      />
    }
  />
</SideNav>
`,
    },
  ],
};
