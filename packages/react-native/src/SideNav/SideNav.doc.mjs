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
    description: "A sidebar navigation component for organizing application pages with sections, nested items, and icons. Use SideNav as the primary navigation when an app has 5 or more destinations or requires hierarchical grouping.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- collapsible takes only the config object: `{}` stands for core’s `true` (the boolean arm is not portable).\n- resizable is web-only: no drag handle or saved width; the width is core’s 260 dp default (the drawer’s width inside AppShell’s mobile drawer, where it never collapses).\n- handleRef is web-only (deprecated; hand the button the same collapsible config).\n- No navigation landmark (React Native has none); the collapsed rail’s flyouts open on a tap, not on hover.\n- topContent and footer are drawn as given in the collapsed rail (clipped to its width).",
    bestPractices: [
      {
        guidance: true,
        description: "Use sections to group related navigation items and help users scan for their destination.",
      },
      {
        guidance: true,
        description: "Pair outline and filled icon variants so the selected state is visually distinct.",
      },
      {
        guidance: true,
        description: "Mark the current page with isSelected: it sets the selected state, so the current destination is announced rather than carried by color alone.",
      },
      {
        guidance: true,
        description: "A collapsible item’s toggle carries the expanded state, and the group it owns is hidden while collapsed. Keep item labels short; they name icon-only items. (On the web, core also renders a navigation landmark and follows the WAI-ARIA disclosure pattern.)",
      },
      {
        guidance: true,
        description: "While the nav is collapsed, an item with children shows them in a submenu flyout. It opens on a tap and stays open until it is dismissed. Do not put an action in there that has no other route to it.",
      },
      {
        guidance: false,
        description: "Include a SideNavHeading when a TopNav is already providing app identity; this duplicates branding.",
      },
      {
        guidance: false,
        description: "Use for filtering content; use tabs or filter buttons instead.",
      },
    ],
  },
  props: [
    {
      name: "header",
      type: "React.ReactNode",
      description: "Header area (typically SideNavHeading). Sticky.",
    },
    {
      name: "topContent",
      type: "React.ReactNode",
      description: "Content below the header, e.g., a create button.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Navigation sections and items. Scrollable.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "Footer area above the icon bar.",
    },
    {
      name: "footerIcons",
      type: "React.ReactNode",
      description: "Footer icon bar. The row cascades a 'sm' size to the interactive children it contains, so its icons and the built-in collapse button come out one height; pass an explicit size on a child to opt out.",
    },
    {
      name: "collapsible",
      type: "{defaultIsCollapsed?: boolean; isCollapsed?: boolean; onCollapsedChange?: (arg0: boolean) => void; hasButton?: boolean; buttonLabel?: string}",
      description: "Enables collapse behavior. true for uncontrolled with default toggle button, or an object for controlled mode and advanced config (defaultIsCollapsed, isCollapsed + onCollapsedChange, hasButton, buttonLabel). A controlled config can also be passed to a SideNavCollapseButton rendered outside this SideNav, so both share one state.",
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
