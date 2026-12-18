// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MobileNavToggle",
  displayName: "Mobile Nav Toggle",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "Hamburger button that opens/closes the mobile nav drawer. Reads open state from AppShell context automatically: does NOT accept isOpen or onOpenChange props. Renders nothing above the mobile breakpoint, without an AppShell mobile context (from AppShell, or an AppShellMobileContext you provide), or when AppShell has no mobile navigation (no side or top nav, mobileNav={false}, or a mobileNav node). A caller onClick runs after the toggle.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Custom content to render instead of the default hamburger icon.",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the toggle button.",
      default: "'Open navigation'",
    },
  ],
  examples: [
    {
      label: "Opens the shell’s drawer",
      code: `
import {AppShell, MobileNav, MobileNavToggle, Text, TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/react-native';

<AppShell
  height="auto"
  topNav={
    <TopNav
      heading={
        <>
          <MobileNavToggle />
          <TopNavHeading heading="Acme" />
        </>
      }
    />
  }
  sideNav={
    <>
      <TopNavItem
        label="Dashboard"
        href="https://example.com/dashboard"
        isSelected
      />
      <TopNavItem
        label="Projects"
        href="https://example.com/projects"
      />
    </>
  }
  mobileNav={
    <MobileNav header="Acme">
      <TopNavItem
        label="Dashboard"
        href="https://example.com/dashboard"
        isSelected
      />
      <TopNavItem
        label="Projects"
        href="https://example.com/projects"
      />
    </MobileNav>
  }
>
  <Text>Page content</Text>
</AppShell>
`,
    },
    {
      label: "Custom content and label",
      code: `
import {AppShell, MobileNav, MobileNavToggle, Text, TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/react-native';

<AppShell
  height="auto"
  topNav={
    <TopNav
      heading={
        <>
          <MobileNavToggle label="Menu">
            <Text type="label">Menu</Text>
          </MobileNavToggle>
          <TopNavHeading heading="Acme" />
        </>
      }
    />
  }
  sideNav={
    <>
      <TopNavItem
        label="Dashboard"
        href="https://example.com/dashboard"
        isSelected
      />
      <TopNavItem
        label="Projects"
        href="https://example.com/projects"
      />
    </>
  }
  mobileNav={
    <MobileNav header="Acme">
      <TopNavItem
        label="Dashboard"
        href="https://example.com/dashboard"
        isSelected
      />
      <TopNavItem
        label="Projects"
        href="https://example.com/projects"
      />
    </MobileNav>
  }
>
  <Text>Page content</Text>
</AppShell>
`,
    },
  ],
};
