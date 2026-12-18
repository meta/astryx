// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SideNav",
  displayName: "Side Nav",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  keywords: [
    "sidenav",
    "sidebar",
    "navigation",
    "drawer",
    "menu",
    "nav",
    "aside",
    "sidemenu",
    "navmenu",
    "sider",
    "treeview",
  ],
  usage: {
    description: "Side Nav.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- collapsible takes only the config object: `{}` stands for core’s `true` (the boolean arm is not portable).\n- resizable is web-only: no drag handle or saved width; the width is core’s 260 dp default (the drawer’s width inside AppShell’s mobile drawer, where it never collapses).\n- handleRef is web-only (deprecated; hand the button the same collapsible config).\n- No navigation landmark (React Native has none); the collapsed rail’s flyouts open on a tap, not on hover.\n- topContent and footer are drawn as given in the collapsed rail (clipped to its width).",
    bestPractices: [
      {
        guidance: true,
        description: "Mark the current page with isSelected: it sets the selected state, so the current destination is announced rather than carried by color alone.",
      },
      {
        guidance: true,
        description: "A collapsible item’s toggle carries the expanded state, and the group it owns is hidden while collapsed. (On the web, core also renders a navigation landmark and follows the WAI-ARIA disclosure pattern.)",
      },
      {
        guidance: true,
        description: "It opens on a tap and stays open until it is dismissed.",
      },
    ],
  },
  props: [
    {
      name: "header",
      type: "React.ReactNode",
      description: "header.",
    },
    {
      name: "topContent",
      type: "React.ReactNode",
      description: "topContent.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "footer.",
    },
    {
      name: "footerIcons",
      type: "React.ReactNode",
      description: "footerIcons.",
    },
    {
      name: "collapsible",
      type: "{defaultIsCollapsed?: boolean; isCollapsed?: boolean; onCollapsedChange?: (arg0: boolean) => void; hasButton?: boolean; buttonLabel?: string}",
      description: "Enables collapse behavior: an object with defaultIsCollapsed (uncontrolled) or isCollapsed + onCollapsedChange (controlled), plus hasButton and buttonLabel for the toggle button.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Destinations",
      code: `
import {SideNav, SideNavItem} from '@astryxdesign/react-native';

<SideNav>
  <SideNavItem
    label="Dashboard"
    icon="viewColumns"
    isSelected
  />
  <SideNavItem label="Projects" icon="funnel" />
  <SideNavItem label="Calendar" icon="calendar" />
  <SideNavItem label="Settings" icon="wrench" />
</SideNav>
`,
    },
    {
      label: "Every zone, collapsible",
      code: `
import {Button, Icon, IconButton, NavIcon, SideNav, SideNavHeading, SideNavItem, SideNavSection, Text} from '@astryxdesign/react-native';

<SideNav
  collapsible={{onCollapsedChange: handleCollapsedChange}}
  header={
    <SideNavHeading
      heading="Acme Console"
      subheading="Production"
      icon={<NavIcon icon={<Icon icon="layers" />} />}
    />
  }
  topContent={
    <Button
      label="Create"
      icon="upload"
      variant="secondary"
      width="fill"
    />
  }
  footer={
    <Text type="supporting" color="secondary" maxLines={1}>
      v0.7.7
    </Text>
  }
  footerIcons={<IconButton label="Search" icon="search" variant="ghost" />}
>
  <SideNavSection title="Workspace">
    <SideNavItem
      label="Dashboard"
      icon="viewColumns"
      isSelected
    />
    <SideNavItem
      label="Projects"
      icon="funnel"
      collapsible={{defaultIsCollapsed: true}}
    >
      <SideNavItem label="Astryx" onClick={handleClick} />
      <SideNavItem label="Catalog" onClick={handleClick} />
    </SideNavItem>
    <SideNavItem label="Calendar" icon="calendar" />
    <SideNavItem label="Settings" icon="wrench" />
  </SideNavSection>
</SideNav>
`,
    },
  ],
};
