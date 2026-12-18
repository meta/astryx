// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "A slide-out drawer for mobile navigation. MobileNav is the mobile counterpart to SideNav and accepts the same children. Use it on narrow viewports where a persistent sidebar is not practical. Inside AppShell, use MobileNavToggle as the trigger; it reads state from context automatically.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- width is not offered: the presenting Drawer sizes the panel by its own rule (400 dp budget, the window less 56 dp below 640 dp) and takes no width; core’s 320 px default and 85vw cap are not applied.\n- side=\"auto\" opens from the window half where MobileNavToggle was last pressed (start when no press is known); another trigger’s position is not read.\n- Children are any navigation content; SideNav parts are not shown here.\n- Drawer’s gaps apply: the library moves no screen-reader focus into the panel (the system Modal does; not measured).",
    bestPractices: [
      {
        guidance: true,
        description: "Share the same nav items between MobileNav and SideNav by extracting them into a variable.",
      },
      {
        guidance: true,
        description: "Provide a header when the drawer's purpose is not obvious from its content.",
      },
      {
        guidance: true,
        description: "Inside AppShell, use MobileNavToggle to open the drawer; it reads state from context. Do not pass isOpen/onOpenChange to the toggle.",
      },
      {
        guidance: false,
        description: "Use MobileNav on desktop: use a persistent SideNav instead.",
      },
    ],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "Whether the drawer is open. Inside AppShell, this is managed automatically via context. Outside AppShell, provide this prop to control the drawer yourself.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Called when the drawer visibility changes (backdrop press, Android back, or close button). Inside AppShell, this is managed automatically via context. While the drawer slides in it takes no tap or drag; assistive technology still acts. After a close, focus returns to the element that opened it once its dialog closes.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Drawer content: typically SideNavSection/SideNavItem, or any ReactNode.",
      required: true,
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "Header content for the drawer. Rendered next to the close button. Pass a string for a simple text heading, or a ReactNode for custom content (logo, search bar, etc.).",
    },
    {
      name: "side",
      type: "'start' | 'end' | 'auto'",
      description: "Which side the drawer slides from. Start is left in LTR, right in RTL. Auto picks a side based on the trigger position.",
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
