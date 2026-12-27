// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MobileNavToggle",
  displayName: "Mobile Nav Toggle",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "The hamburger button that opens and closes AppShell's mobile drawer.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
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
