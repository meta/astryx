// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MobileNav",
  displayName: "Mobile Nav",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  keywords: [
    "mobilenav",
    "drawer",
    "sidebar",
    "navigation",
    "hamburger",
    "menu",
    "offcanvas",
    "slideout",
    "navdrawer",
    "toggle",
  ],
  usage: {
    description: "The slide-out navigation drawer for narrow windows.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- width is not offered: the presenting Drawer sizes the panel by its own rule (400 dp budget, the window less 56 dp below 640 dp) and takes no width; core’s 320 px default and 85vw cap are not applied.\n- side=\"auto\" opens from the window half where MobileNavToggle was last pressed (start when no press is known); another trigger’s position is not read.\n- Children are any navigation content; SideNav parts are not shown here.\n- Drawer’s gaps apply: the library moves no screen-reader focus into the panel (the system Modal does; not measured).",
    bestPractices: [],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "isOpen.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Called when the drawer visibility changes (backdrop press, Android back, or close button). While the drawer slides in it takes no tap or drag; assistive technology still acts.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "header.",
    },
    {
      name: "side",
      type: "'start' | 'end' | 'auto'",
      description: "side.",
      default: "'auto'",
    },
  ],
  examples: [
    {
      label: "Navigation drawer",
      code: `
import {Button, MobileNav, TopNavItem} from '@astryxdesign/react-native';

// DrawerPreview is the doc site’s static drawing of the open drawer; in an app the MobileNav slides it in from its edge.
<>
  <Button
    label="Open navigation"
    icon="menu"
    variant="secondary"
    onClick={handleClick}
  />
  <MobileNav
    header="Navigation"
    side="start"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <TopNavItem
      label="Dashboard"
      href="https://example.com/dashboard"
      isSelected
    />
    <TopNavItem
      label="Projects"
      href="https://example.com/projects"
    />
    <TopNavItem
      label="Settings"
      href="https://example.com/settings"
    />
  </MobileNav>
  <DrawerPreview
    header="Navigation"
    side="start"
  >
    <TopNavItem
      label="Dashboard"
      href="https://example.com/dashboard"
      isSelected
    />
    <TopNavItem
      label="Projects"
      href="https://example.com/projects"
    />
    <TopNavItem
      label="Settings"
      href="https://example.com/settings"
    />
  </DrawerPreview>
</>
`,
    },
    {
      label: "Custom header and a mega menu section, from the end edge",
      code: `
import {Button, Icon, MobileNav, TopNavItem, TopNavMegaMenu, TopNavMegaMenuItem} from '@astryxdesign/react-native';

// DrawerPreview is the doc site’s static drawing of the open drawer; in an app the MobileNav slides it in from its edge.
<>
  <Button
    label="Menu"
    icon="menu"
    variant="ghost"
    onClick={handleClick}
  />
  <MobileNav
    side="end"
    header={<Icon icon="check" label="Acme" />}
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <TopNavItem
      label="Dashboard"
      href="https://example.com/dashboard"
      isSelected
    />
    <TopNavItem
      label="Projects"
      href="https://example.com/projects"
    />
    <TopNavItem
      label="Settings"
      href="https://example.com/settings"
    />
    <TopNavMegaMenu
      label="Products"
      items={
        <>
          <TopNavMegaMenuItem
            title="Analytics"
            description="Usage metrics"
            href="https://example.com/analytics"
          />
          <TopNavMegaMenuItem
            title="Automation"
            description="Workflows"
            href="https://example.com/automation"
          />
        </>
      }
    />
  </MobileNav>
  <DrawerPreview
    header={<Icon icon="check" label="Acme" />}
    side="end"
  >
    <TopNavItem
      label="Dashboard"
      href="https://example.com/dashboard"
      isSelected
    />
    <TopNavItem
      label="Projects"
      href="https://example.com/projects"
    />
    <TopNavItem
      label="Settings"
      href="https://example.com/settings"
    />
    <TopNavMegaMenu
      label="Products"
      items={
        <>
          <TopNavMegaMenuItem
            title="Analytics"
            description="Usage metrics"
            href="https://example.com/analytics"
          />
          <TopNavMegaMenuItem
            title="Automation"
            description="Workflows"
            href="https://example.com/automation"
          />
        </>
      }
    />
  </DrawerPreview>
</>
`,
    },
  ],
};
